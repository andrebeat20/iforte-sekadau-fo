import {
  deleteTeamPhotos,
  fetchTeamPhotoAsDataUrl,
  isTeamSyncConfigured,
  uploadTeamPhoto,
} from './teamSyncService';

const DB_NAME = 'iforte_sekadau_fo_photos_v1';
const STORE_NAME = 'photos';
const PENDING_UPLOAD_KEY = 'iforte_sekadau_pending_photos_v1';
const DB_VERSION = 1;

// In-memory LRU cache agar thumbnail tampil instan 60fps tanpa baca IndexedDB berulang
const memoryCache = new Map<string, string>();
const MAX_MEM_ITEMS = 120;

function setMemCache(id: string, dataUrl: string): void {
  if (memoryCache.size >= MAX_MEM_ITEMS) {
    const oldest = memoryCache.keys().next().value;
    if (oldest) memoryCache.delete(oldest);
  }
  memoryCache.set(id, dataUrl);
}

function getPendingPhotoIds(): string[] {
  try {
    const raw = window.localStorage.getItem(PENDING_UPLOAD_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function setPendingPhotoIds(ids: string[]): void {
  try {
    window.localStorage.setItem(PENDING_UPLOAD_KEY, JSON.stringify(ids));
  } catch {
    // ignore
  }
}

function markPendingUpload(id: string): void {
  const curr = getPendingPhotoIds();
  if (!curr.includes(id)) {
    setPendingPhotoIds([...curr, id]);
  }
}

function clearPendingUpload(id: string): void {
  const curr = getPendingPhotoIds();
  if (curr.includes(id)) {
    setPendingPhotoIds(curr.filter((item) => item !== id));
  }
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openPhotoDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia di browser ini.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Gagal membuka IndexedDB foto.'));
  });
  return dbPromise;
}

async function putLocalPhoto(id: string, dataUrl: string): Promise<void> {
  setMemCache(id, dataUrl);
  const db = await openPhotoDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(dataUrl, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Gagal menyimpan foto lokal.'));
  });
}

async function getLocalPhoto(id: string): Promise<string | null> {
  const cached = memoryCache.get(id);
  if (cached) return cached;
  try {
    const db = await openPhotoDb();
    const result = await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => reject(req.error);
    });
    if (result) setMemCache(id, result);
    return result;
  } catch {
    return null;
  }
}

/**
 * Menyimpan foto ke IndexedDB secara instan (offline-first),
 * lalu otomatis mengunggah ke Supabase Storage tim jika dikonfigurasi & online.
 */
export async function savePhotoData(id: string, dataUrl: string): Promise<void> {
  await putLocalPhoto(id, dataUrl);

  if (isTeamSyncConfigured()) {
    const uploaded = await uploadTeamPhoto(id, dataUrl);
    if (uploaded) {
      clearPendingUpload(id);
    } else {
      markPendingUpload(id);
    }
  }
}

/**
 * Membaca foto dari cache -> IndexedDB -> otomatis ambil dari Supabase Storage tim
 * (jika foto diambil oleh HP teknisi lain) lalu simpan lokal untuk akses offline berikutnya.
 */
export async function getPhotoData(id: string): Promise<string | null> {
  const local = await getLocalPhoto(id);
  if (local) return local;

  if (isTeamSyncConfigured()) {
    const remote = await fetchTeamPhotoAsDataUrl(id);
    if (remote) {
      try {
        await putLocalPhoto(id, remote);
      } catch {
        setMemCache(id, remote);
      }
      return remote;
    }
  }
  return null;
}

/**
 * Mengunggah ulang foto yang sempat tertunda saat teknisi berada di area tanpa sinyal.
 */
export async function flushPendingPhotoUploads(): Promise<number> {
  if (!isTeamSyncConfigured()) return 0;
  const pending = getPendingPhotoIds();
  if (pending.length === 0) return 0;

  let uploadedCount = 0;
  for (const id of pending) {
    const dataUrl = await getLocalPhoto(id);
    if (!dataUrl) {
      clearPendingUpload(id);
      continue;
    }
    const ok = await uploadTeamPhoto(id, dataUrl);
    if (ok) {
      clearPendingUpload(id);
      uploadedCount += 1;
    }
  }
  return uploadedCount;
}

export async function deletePhotoData(id: string): Promise<void> {
  memoryCache.delete(id);
  clearPendingUpload(id);
  try {
    const db = await openPhotoDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore cleanup failure
  }
  if (isTeamSyncConfigured()) {
    void deleteTeamPhotos([id]);
  }
}

export async function deleteMultiplePhotos(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  for (const id of ids) {
    memoryCache.delete(id);
    clearPendingUpload(id);
  }
  try {
    const db = await openPhotoDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const id of ids) {
        store.delete(id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
  if (isTeamSyncConfigured()) {
    void deleteTeamPhotos(ids);
  }
}

export async function clearAllPhotos(): Promise<void> {
  memoryCache.clear();
  setPendingPhotoIds([]);
  try {
    const db = await openPhotoDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}
