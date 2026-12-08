import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(url && anonKey)

/** `true` cuando la app debe usar el backend real (nunca durante los tests). */
export const isSupabaseDataSource =
  import.meta.env.MODE !== 'test' && import.meta.env.VITE_DATA_SOURCE === 'supabase'

let client: SupabaseClient | null = null

/**
 * Cliente único de Supabase (solo anon key + sesión del usuario; el acceso a datos
 * lo restringe RLS). Se crea de forma perezosa para que el modo local y los tests
 * no fallen si faltan las variables de entorno.
 */
export function getSupabase(): SupabaseClient {
  if (client) return client
  if (!url || !anonKey) {
    throw new Error(
      'Faltan VITE_SUPABASE_URL y/o VITE_SUPABASE_ANON_KEY. Copia client/.env.example a client/.env.local.',
    )
  }
  client = createClient(url, anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  })
  return client
}

/**
 * Auto-login temporal SOLO para desarrollo. Las variables `VITE_*` se incrustan
 * en el bundle, así que este atajo jamás debe usarse en producción. Si faltan
 * las credenciales o ya hay sesión, no hace nada.
 */
export async function ensureDevSession(): Promise<void> {
  if (!import.meta.env.DEV) return

  const email = import.meta.env.VITE_DEV_AUTH_EMAIL
  const password = import.meta.env.VITE_DEV_AUTH_PASSWORD
  if (!email || !password) return

  const supabase = getSupabase()
  const { data } = await supabase.auth.getSession()
  if (data.session) return

  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) {
    throw new Error(`No se pudo iniciar sesión de desarrollo: ${error.message}`)
  }
}
