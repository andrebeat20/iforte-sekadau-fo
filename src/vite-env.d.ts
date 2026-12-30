/// <reference types="vite/client" />
/// <reference types="google.maps" />

interface ImportMetaEnv {
  readonly VITE_GOOGLE_MAPS_API_KEY?: string;
  readonly VITE_GOOGLE_MAPS_MAP_ID?: string;
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_TEAM_ROOM_ID?: string;
  readonly VITE_APP_ACCESS_PIN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
