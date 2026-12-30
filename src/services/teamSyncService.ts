import type { SupabaseClient, RealtimeChannel } from '@supabase/supabase-js';
import type { FieldDatabase } from '../types/field';
import { DB_VERSION } from './storageService';

const ROOM_STORAGE_KEY = 'iforte_sekadau_team_room_v1';
const DEVICE_ID_KEY = 'iforte_sekadau_device_id_v1';
const LOCAL_AUTH_SESSION_KEY = 'iforte_sekadau_local_session_v1';
const PHOTO_BUCKET = 'field-photos';
const WORKSPACE_TABLE = 'field_workspaces';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const SUPABASE_ANON_KEY =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';
const DEFAULT_ROOM_ID =
  (import.meta.env.VITE_TEAM_ROOM_ID as string | undefined)?.trim() || 'iforte-sekadau-tim';
const LOCAL_ACCESS_PIN =
  (import.meta.env.VITE_APP_ACCESS_PIN as string | undefined)?.trim() || '';
export const TEAM_AUTH_DOMAIN = 'iforte.monivexa.id';

function resolveAuthEmail(input: string): string {
  const cleaned = input.trim().toLowerCase();
  if (cleaned.includes('@')) return cleaned;
  const safeUser = cleaned.replace(/[^a-z0-9._-]/g, '');
  return `${safeUser}@${TEAM_AUTH_DOMAIN}`;
}

function formatDisplayUsername(emailOrUser: string): string {
  if (!emailOrUser) return 'Teknisi';
  if (emailOrUser.toLowerCase().endsWith(`@${TEAM_AUTH_DOMAIN}`)) {
    return emailOrUser.slice(0, -(TEAM_AUTH_DOMAIN.length + 1));
  }
  return emailOrUser.includes('@') ? emailOrUser.split('@')[0] : emailOrUser;
}

export type TeamSyncStatus =
  | 'unconfigured'
  | 'connecting'
  | 'live'
  | 'syncing'
  | 'offline'
  | 'error';

export interface TeamAuthUser {
  id: string;
  email: string;
  displayName: string;
  mode: 'supabase' | 'local';
}

export function isTeamSyncConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

export function getActiveTeamRoomId(): string {
  try {
    const saved = window.localStorage.getItem(ROOM_STORAGE_KEY)?.trim();
    if (saved) return saved;
  } catch {
    // ignore
  }
  return DEFAULT_ROOM_ID;
}

export function setActiveTeamRoomId(roomId: string): string {
  const clean = roomId
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-');
  const finalRoom = clean || DEFAULT_ROOM_ID;
  try {
    window.localStorage.setItem(ROOM_STORAGE_KEY, finalRoom);
  } catch {
    // ignore
  }
  return finalRoom;
}

export function getDeviceId(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    window.localStorage.setItem(DEVICE_ID_KEY, id);
    return id;
  } catch {
    return `dev_${Math.random().toString(36).slice(2, 10)}`;
  }
}

let clientPromise: Promise<SupabaseClient> | null = null;

async function getSupabaseClient(): Promise<SupabaseClient> {
  if (!isTeamSyncConfigured()) {
    throw new Error('Supabase belum dikonfigurasi (VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY).');
  }
  if (!clientPromise) {
    clientPromise = import('@supabase/supabase-js').then(({ createClient }) =>
      createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
        },
        realtime: { params: { eventsPerSecond: 4 } },
      })
    );
  }
  return clientPromise;
}

// =====================================================================
// AUTHENTICATION (Supabase Email+Password saat online, atau PIN lokal saat dev)
// =====================================================================

function loadLocalSession(): TeamAuthUser | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_AUTH_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TeamAuthUser>;
    if (parsed && parsed.email && parsed.mode === 'local') {
      return {
        id: parsed.id || 'local_user',
        email: parsed.email,
        displayName: parsed.displayName || parsed.email,
        mode: 'local',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function getInitialAuthUser(): Promise<TeamAuthUser | null> {
  if (!isTeamSyncConfigured()) {
    return loadLocalSession();
  }
  try {
    const supabase = await getSupabaseClient();
    const { data } = await supabase.auth.getSession();
    const u = data.session?.user;
    if (!u) return null;
    return {
      id: u.id,
      email: u.email || 'teknisi',
      displayName:
        (u.user_metadata?.full_name as string | undefined) ||
        formatDisplayUsername(u.email || 'Teknisi'),
      mode: 'supabase',
    };
  } catch {
    return null;
  }
}

export async function subscribeTeamAuth(
  onAuthChange: (user: TeamAuthUser | null) => void
): Promise<() => void> {
  if (!isTeamSyncConfigured()) {
    return () => {};
  }
  const supabase = await getSupabaseClient();
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((_event, session) => {
    const u = session?.user;
    if (!u) {
      onAuthChange(null);
    } else {
      onAuthChange({
        id: u.id,
        email: u.email || 'teknisi',
        displayName:
          (u.user_metadata?.full_name as string | undefined) ||
          formatDisplayUsername(u.email || 'Teknisi'),
        mode: 'supabase',
      });
    }
  });
  return () => subscription.unsubscribe();
}

export async function signInTeam(identifier: string, password: string): Promise<TeamAuthUser> {
  const cleanId = identifier.trim();
  const cleanPass = password;

  if (!cleanId || !cleanPass) {
    throw new Error('Username / ID Teknisi dan Password wajib diisi.');
  }

  // Mode Produksi (Supabase Auth — otomatis ubah username singkat -> username@iforte.monivexa.id)
  if (isTeamSyncConfigured()) {
    const authEmail = resolveAuthEmail(cleanId);
    const supabase = await getSupabaseClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: authEmail,
      password: cleanPass,
    });
    if (error || !data.user) {
      const msg = error?.message?.toLowerCase() || '';
      if (msg.includes('invalid login credentials')) {
        throw new Error('Username / ID Teknisi atau password salah.');
      }
      if (msg.includes('email not confirmed')) {
        throw new Error('Akun belum dikonfirmasi oleh admin di Supabase.');
      }
      throw new Error(error?.message || 'Gagal masuk ke sistem tim.');
    }

    const u = data.user;
    return {
      id: u.id,
      email: u.email || authEmail,
      displayName:
        (u.user_metadata?.full_name as string | undefined) ||
        formatDisplayUsername(u.email || cleanId),
      mode: 'supabase',
    };
  }

  // Mode Lokal (saat Supabase belum diisi di .env)
  const expectedPin = LOCAL_ACCESS_PIN || 'iforte2026';
  if (cleanPass !== expectedPin) {
    throw new Error('Kode akses / password salah.');
  }

  const localUser: TeamAuthUser = {
    id: `local_${cleanId.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
    email: cleanId,
    displayName: cleanId.includes('@') ? cleanId.split('@')[0] : cleanId,
    mode: 'local',
  };
  try {
    window.localStorage.setItem(LOCAL_AUTH_SESSION_KEY, JSON.stringify(localUser));
  } catch {
    // ignore
  }
  return localUser;
}

export async function signOutTeam(): Promise<void> {
  try {
    window.localStorage.removeItem(LOCAL_AUTH_SESSION_KEY);
  } catch {
    // ignore
  }
  if (isTeamSyncConfigured()) {
    const supabase = await getSupabaseClient();
    await supabase.auth.signOut();
  }
}

// =====================================================================
// DATABASE SYNC & REALTIME
// =====================================================================

function normalizeRemoteDb(raw: unknown, updatedAt?: number): FieldDatabase {
  const parsed = (raw && typeof raw === 'object' ? raw : {}) as Partial<FieldDatabase>;
  return {
    version: typeof parsed.version === 'number' ? parsed.version : DB_VERSION,
    updatedAt:
      typeof updatedAt === 'number'
        ? updatedAt
        : typeof parsed.updatedAt === 'number'
        ? parsed.updatedAt
        : Date.now(),
    sites: Array.isArray(parsed.sites) ? parsed.sites : [],
    backboneSegments: Array.isArray(parsed.backboneSegments) ? parsed.backboneSegments : [],
    jointboxes: Array.isArray(parsed.jointboxes) ? parsed.jointboxes : [],
    markers: Array.isArray(parsed.markers) ? parsed.markers : [],
    savedRoutes: Array.isArray(parsed.savedRoutes) ? parsed.savedRoutes : [],
    tickets: Array.isArray(parsed.tickets) ? parsed.tickets : [],
  };
}

export async function pullTeamDatabase(
  roomId = getActiveTeamRoomId()
): Promise<{ db: FieldDatabase; updatedAt: number; updatedBy: string } | null> {
  const supabase = await getSupabaseClient();
  const { data, error } = await supabase
    .from(WORKSPACE_TABLE)
    .select('data, updated_at, updated_by')
    .eq('room_id', roomId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || 'Gagal mengambil data tim dari Supabase.');
  }
  if (!data) return null;

  return {
    db: normalizeRemoteDb(data.data, Number(data.updated_at)),
    updatedAt: Number(data.updated_at) || Date.now(),
    updatedBy: String(data.updated_by || ''),
  };
}

export async function pushTeamDatabase(
  db: FieldDatabase,
  roomId = getActiveTeamRoomId(),
  actorEmail?: string
): Promise<number> {
  const supabase = await getSupabaseClient();
  const now = Date.now();
  const payload: FieldDatabase = {
    ...db,
    version: DB_VERSION,
    updatedAt: now,
  };

  const marker = actorEmail ? `${getDeviceId()}|${actorEmail}` : getDeviceId();

  const { error } = await supabase.from(WORKSPACE_TABLE).upsert(
    {
      room_id: roomId,
      data: payload,
      updated_at: now,
      updated_by: marker,
    },
    { onConflict: 'room_id' }
  );

  if (error) {
    throw new Error(error.message || 'Gagal menyimpan data tim ke Supabase.');
  }
  return now;
}

export async function subscribeTeamRealtime(
  roomId: string,
  onRemoteUpdate: (db: FieldDatabase, updatedBy: string) => void,
  onStatusChange?: (status: TeamSyncStatus) => void
): Promise<() => void> {
  if (!isTeamSyncConfigured()) {
    onStatusChange?.('unconfigured');
    return () => {};
  }

  onStatusChange?.('connecting');
  const supabase = await getSupabaseClient();
  const myDeviceId = getDeviceId();

  const channel: RealtimeChannel = supabase
    .channel(`room:${roomId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: WORKSPACE_TABLE,
        filter: `room_id=eq.${roomId}`,
      },
      (payload) => {
        const row = payload.new as
          | { data?: unknown; updated_at?: number; updated_by?: string }
          | undefined;
        if (!row || !row.data) return;
        const updatedBy = String(row.updated_by || '');
        const senderDevice = updatedBy.split('|')[0];
        if (senderDevice && senderDevice === myDeviceId) return;

        const remoteDb = normalizeRemoteDb(row.data, Number(row.updated_at));
        const rawSender = updatedBy.includes('|') ? updatedBy.split('|')[1] : 'tim';
        const senderLabel = formatDisplayUsername(rawSender);
        onRemoteUpdate(remoteDb, senderLabel);
      }
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        onStatusChange?.('live');
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        onStatusChange?.('error');
      } else if (status === 'CLOSED') {
        onStatusChange?.('offline');
      }
    });

  return () => {
    void supabase.removeChannel(channel);
  };
}

// =====================================================================
// PRIVATE PHOTO STORAGE (Hanya bisa diakses teknisi yang sudah login!)
// =====================================================================

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function photoStoragePath(photoId: string, roomId = getActiveTeamRoomId()): string {
  return `${roomId}/${photoId}.jpg`;
}

export async function uploadTeamPhoto(
  photoId: string,
  dataUrl: string,
  roomId = getActiveTeamRoomId()
): Promise<boolean> {
  if (!isTeamSyncConfigured()) return false;
  try {
    const supabase = await getSupabaseClient();
    const blob = dataUrlToBlob(dataUrl);
    const { error } = await supabase.storage
      .from(PHOTO_BUCKET)
      .upload(photoStoragePath(photoId, roomId), blob, {
        contentType: 'image/jpeg',
        upsert: true,
        cacheControl: '31536000',
      });
    return !error;
  } catch {
    return false;
  }
}

export async function fetchTeamPhotoAsDataUrl(
  photoId: string,
  roomId = getActiveTeamRoomId()
): Promise<string | null> {
  if (!isTeamSyncConfigured()) return null;
  try {
    const supabase = await getSupabaseClient();
    // Menggunakan download() terautentikasi sehingga bucket privat 100% aman dari publik
    const { data: blob, error } = await supabase.storage
      .from(PHOTO_BUCKET)
      .download(photoStoragePath(photoId, roomId));
    if (error || !blob) return null;

    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function deleteTeamPhotos(
  photoIds: string[],
  roomId = getActiveTeamRoomId()
): Promise<void> {
  if (!isTeamSyncConfigured() || photoIds.length === 0) return;
  try {
    const supabase = await getSupabaseClient();
    const paths = photoIds.map((id) => photoStoragePath(id, roomId));
    await supabase.storage.from(PHOTO_BUCKET).remove(paths);
  } catch {
    // ignore cleanup failure when offline
  }
}
