import type { AppData, MovementInput, MovementResult, Product, ProductInput } from '@/domain/types'

export type RepoErrorCode =
  | 'DUPLICATE_SKU'
  | 'INSUFFICIENT_STOCK'
  | 'NOT_FOUND'
  | 'INACTIVE_PRODUCT'
  | 'VALIDATION'
  | 'UNKNOWN'

export interface RepoError {
  code: RepoErrorCode
  message: string
}

export type RepoResult<T> = { ok: true; data: T } | { ok: false; error: RepoError }

/**
 * Contrato de datos de la aplicación.
 *
 * El adaptador local (localStorage) y el futuro adaptador de Supabase deben
 * implementar exactamente esta interfaz. Las páginas nunca hablan con
 * localStorage ni con Supabase directamente.
 */
export interface InventoryRepository {
  getSnapshot(): Promise<AppData>
  createProduct(input: ProductInput): Promise<RepoResult<Product>>
  updateProduct(id: string, input: ProductInput): Promise<RepoResult<Product>>
  setProductActive(id: string, active: boolean): Promise<RepoResult<void>>
  registerMovement(input: MovementInput): Promise<RepoResult<MovementResult>>
  /** Solo para el adaptador local/dev. En Supabase será un RPC de desarrollo o no existirá. */
  resetDemo(): Promise<void>
}

export const STORAGE_KEY = 'ferreteria.v1'
