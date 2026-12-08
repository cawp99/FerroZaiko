/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL del proyecto Supabase, p. ej. https://lhfbenahkrjisuxmadcz.supabase.co */
  readonly VITE_SUPABASE_URL?: string
  /** Clave pública (anon / publishable). NUNCA la service_role. */
  readonly VITE_SUPABASE_ANON_KEY?: string
  /** 'supabase' usa el backend real; cualquier otro valor usa localStorage. */
  readonly VITE_DATA_SOURCE?: string
  /** Auto-login temporal de desarrollo. Solo se usa con VITE_DATA_SOURCE=supabase y en modo DEV. */
  readonly VITE_DEV_AUTH_EMAIL?: string
  readonly VITE_DEV_AUTH_PASSWORD?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
