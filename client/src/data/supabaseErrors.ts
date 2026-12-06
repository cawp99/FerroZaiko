import type { RepoError, RepoErrorCode } from './repository'

/** Forma mínima de un error de PostgREST / supabase-js (sin acoplarse a sus tipos). */
export interface SupabaseLikeError {
  message?: string | null
  details?: string | null
  hint?: string | null
  code?: string | null
}

/**
 * `RepoErrorCode` (contrato compartido) todavía no tiene un código de sesión. Mientras
 * Carlos no lo agregue, los errores de sesión salen como `UNKNOWN` con este mensaje fijo,
 * y `isSessionExpired()` permite detectarlos para redirigir al login.
 */
export const SESSION_EXPIRED_MESSAGE =
  'Tu sesión expiró o no has iniciado sesión. Inicia sesión de nuevo.'

export function isSessionExpired(error: RepoError): boolean {
  return error.message === SESSION_EXPIRED_MESSAGE
}

const SESSION_ERROR: RepoError = { code: 'UNKNOWN', message: SESSION_EXPIRED_MESSAGE }

/** Códigos que el RPC puede lanzar (UNAUTHENTICATED se trata aparte). */
const RPC_CODES: ReadonlySet<string> = new Set([
  'VALIDATION',
  'NOT_FOUND',
  'INACTIVE_PRODUCT',
  'INSUFFICIENT_STOCK',
])

const DEFAULT_MESSAGES: Record<RepoErrorCode, string> = {
  DUPLICATE_SKU: 'Ya existe un producto con ese código (SKU).',
  INSUFFICIENT_STOCK: 'No hay existencias suficientes para esta salida.',
  NOT_FOUND: 'El registro no existe.',
  INACTIVE_PRODUCT: 'El producto está inactivo.',
  VALIDATION: 'Los datos enviados no son válidos.',
  UNKNOWN: 'Ocurrió un error inesperado. Intenta de nuevo.',
}

function isAuthError(error: SupabaseLikeError): boolean {
  const message = (error.message ?? '').toLowerCase()
  return (
    error.code === '42501' || // permission denied / RLS (rol anon sin privilegios)
    error.code === 'PGRST301' || // JWT inválido o expirado
    error.code === 'PGRST303' ||
    message.includes('jwt expired') ||
    message.includes('not authenticated')
  )
}

function isNetworkError(error: SupabaseLikeError): boolean {
  const message = (error.message ?? '').toLowerCase()
  return message.includes('failed to fetch') || message.includes('networkerror')
}

/**
 * Traduce un error de `supabase.rpc('register_inventory_movement')`.
 * La RPC lanza `raise exception 'CODIGO' using detail = 'texto legible'`, que
 * PostgREST entrega como `message = CODIGO` y `details = texto legible`.
 */
export function translateRpcError(error: SupabaseLikeError): RepoError {
  const token = (error.message ?? '').trim().toUpperCase()
  if (token === 'UNAUTHENTICATED') return SESSION_ERROR
  if (RPC_CODES.has(token)) {
    const code = token as RepoErrorCode
    return { code, message: error.details?.trim() || DEFAULT_MESSAGES[code] }
  }
  if (isAuthError(error)) {
    return SESSION_ERROR
  }
  if (isNetworkError(error)) {
    return { code: 'UNKNOWN', message: 'No se pudo conectar con el servidor. Revisa tu conexión.' }
  }
  return { code: 'UNKNOWN', message: DEFAULT_MESSAGES.UNKNOWN }
}

/** Traduce errores de INSERT/UPDATE/SELECT directos sobre tablas (productos, categorías). */
export function translateDbError(error: SupabaseLikeError): RepoError {
  if (error.code === '23505') {
    // Único índice único relevante en products es el SKU (products_sku_uidx).
    return { code: 'DUPLICATE_SKU', message: DEFAULT_MESSAGES.DUPLICATE_SKU }
  }
  if (error.code === '23503' || error.code === '23514' || error.code === '23502') {
    // FK inexistente, CHECK o NOT NULL: dato inválido enviado por el cliente.
    return { code: 'VALIDATION', message: 'Revisa los datos: grupo inexistente o valores inválidos.' }
  }
  if (isAuthError(error)) {
    return SESSION_ERROR
  }
  if (isNetworkError(error)) {
    return { code: 'UNKNOWN', message: 'No se pudo conectar con el servidor. Revisa tu conexión.' }
  }
  return { code: 'UNKNOWN', message: DEFAULT_MESSAGES.UNKNOWN }
}

/** Escapa `%`, `_` y `\` para usarlos como texto literal dentro de un patrón ILIKE. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`)
}
