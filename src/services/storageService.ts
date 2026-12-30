import type { FieldDatabase } from '../types/field';

const STORAGE_KEY = 'iforte_sekadau_fo_db_v1';
export const DB_VERSION = 1;

export function createEmptyDatabase(): FieldDatabase {
  return {
    version: DB_VERSION,
    updatedAt: Date.now(),
    sites: [],
    backboneSegments: [],
    jointboxes: [],
    markers: [],
    savedRoutes: [],
    tickets: [],
  };
}

export function loadDatabase(): FieldDatabase {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyDatabase();
    const parsed = JSON.parse(raw) as Partial<FieldDatabase>;
    return {
      version: typeof parsed.version === 'number' ? parsed.version : DB_VERSION,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
      sites: Array.isArray(parsed.sites) ? parsed.sites : [],
      backboneSegments: Array.isArray(parsed.backboneSegments) ? parsed.backboneSegments : [],
      jointboxes: Array.isArray(parsed.jointboxes) ? parsed.jointboxes : [],
      markers: Array.isArray(parsed.markers) ? parsed.markers : [],
      savedRoutes: Array.isArray(parsed.savedRoutes) ? parsed.savedRoutes : [],
      tickets: Array.isArray(parsed.tickets) ? parsed.tickets : [],
    };
  } catch {
    return createEmptyDatabase();
  }
}

export function saveDatabase(db: FieldDatabase): { ok: boolean; error?: string } {
  try {
    const payload: FieldDatabase = {
      ...db,
      version: DB_VERSION,
      updatedAt: Date.now(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { ok: true };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Penyimpanan lokal penuh atau tidak dapat diakses.';
    return { ok: false, error: message };
  }
}

export function clearDatabase(): FieldDatabase {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return createEmptyDatabase();
}
