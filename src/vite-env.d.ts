/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
interface Window {
  __NEXA_CONFIG__?: { SUPABASE_URL?: string; SUPABASE_ANON_KEY?: string };
}
