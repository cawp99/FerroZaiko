import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabase } from '@/lib/supabase'
import type {
  AppData,
  Category,
  MovementResult,
  Product,
  ProductInput,
  StockStatus,
  User,
} from '@/domain/types'
import {
  toCategory,
  toMovement,
  toProduct,
  toStockRecord,
  toWarehouse,
  type BalanceRow,
  type CategoryRow,
  type MovementRow,
  type ProductRow,
  type WarehouseRow,
} from './supabaseMappers'
import type { InventoryRepository, RepoErrorCode, RepoResult } from './repository'
import {
  escapeLike,
  translateDbError,
  translateRpcError,
  type SupabaseLikeError,
} from './supabaseErrors'

const PAGE_SIZE = 1000
const SNAPSHOT_VERSION = 1

const PRODUCT_COLUMNS =
  'id, sku, name, barcode, category_id, unit_of_measure, min_stock, sale_price, is_active'
const MOVEMENT_COLUMNS =
  'id, folio, product_id, warehouse_id, movement_type, quantity, unit_cost, reference_type, stock_after, observations, created_by, movement_date, created_at'

type QueryResult = { data: unknown; error: SupabaseLikeError | null }

function fail<T>(code: RepoErrorCode, message: string): RepoResult<T> {
  return { ok: false, error: { code, message } }
}

/** PostgREST corta cada respuesta en 1000 filas: se pagina hasta traer todo. */
async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<QueryResult>,
): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1)
    if (error) throw error
    const chunk = (data ?? []) as T[]
    rows.push(...chunk)
    if (chunk.length < PAGE_SIZE) break
  }
  return rows
}

function initialsOf(name: string): string {
  const parts = name.split(/[\s._-]+/).filter(Boolean)
  return (parts[0]?.[0] ?? '?').concat(parts[1]?.[0] ?? '').toUpperCase()
}

/**
 * La UI resuelve `movement.userId` contra `data.users`. Se arma la lista con los
 * autores distintos de los movimientos; el usuario con sesión usa su correo.
 */
function buildUsers(
  movements: MovementRow[],
  session: { id: string; email?: string | null } | null,
): User[] {
  const ids = new Set<string>()
  if (session) ids.add(session.id)
  for (const movement of movements) if (movement.created_by) ids.add(movement.created_by)

  return [...ids].map((id) => {
    const name =
      session && id === session.id ? (session.email?.split('@')[0] ?? 'Operador') : 'Operador'
    return { id, name, role: 'almacen' as const, initials: initialsOf(name) }
  })
}

interface NormalizedProduct {
  sku: string
  name: string
  unit: ProductInput['unit']
  minStock: number
  price: number | null
  barcode: string | null
}

function normalizeProduct(input: ProductInput): NormalizedProduct {
  return {
    sku: input.sku.trim().toUpperCase(),
    name: input.name.trim(),
    unit: input.unit,
    minStock: input.minStock,
    price: input.price ?? null,
    barcode: input.barcode?.trim() || null,
  }
}

function validateProduct(input: NormalizedProduct): string | null {
  if (!input.sku) return 'El código (SKU) es obligatorio.'
  if (!input.name) return 'El nombre es obligatorio.'
  if (!Number.isInteger(input.minStock) || input.minStock < 0) {
    return 'El stock mínimo debe ser un entero mayor o igual a cero.'
  }
  if (input.price !== null && (!Number.isFinite(input.price) || input.price < 0)) {
    return 'El precio no puede ser negativo.'
  }
  return null
}

/**
 * Repositorio de Supabase = el contrato `InventoryRepository` + `createCategory`.
 * Los grupos nuevos se crean con `createCategory` y luego se usa su id en `createProduct`;
 * así no hace falta cambiar `ProductInput`.
 */
export interface SupabaseInventoryRepository extends InventoryRepository {
  /** Busca un grupo por nombre (sin distinguir mayúsculas) o lo crea. */
  createCategory(name: string): Promise<RepoResult<Category>>
}

export function createSupabaseRepository(
  getClient: () => SupabaseClient,
): SupabaseInventoryRepository {
  /** Busca el grupo por nombre (sin distinguir mayúsculas); si no existe, lo crea. */
  async function getOrCreateCategory(
    client: SupabaseClient,
    rawName: string,
  ): Promise<RepoResult<CategoryRow>> {
    const name = rawName.trim()
    if (!name) return fail('VALIDATION', 'El nombre del grupo es obligatorio.')

    const findByName = async () =>
      client.from('categories').select('id, name, parent_id').ilike('name', escapeLike(name)).limit(1)

    const found = await findByName()
    if (found.error) return { ok: false, error: translateDbError(found.error) }
    const existing = (found.data as CategoryRow[] | null)?.[0]
    if (existing) return { ok: true, data: existing }

    const created = await client
      .from('categories')
      .insert({ name })
      .select('id, name, parent_id')
      .single()
    if (created.error) {
      // Otra sesión creó el mismo grupo entre la búsqueda y el insert.
      if (created.error.code === '23505') {
        const retry = await findByName()
        const again = (retry.data as CategoryRow[] | null)?.[0]
        if (again) return { ok: true, data: again }
      }
      return { ok: false, error: translateDbError(created.error) }
    }
    return { ok: true, data: created.data as unknown as CategoryRow }
  }

  function parseCategoryId(input: ProductInput): RepoResult<number> {
    const id = Number(input.categoryId)
    if (!Number.isInteger(id) || id <= 0) return fail('VALIDATION', 'Selecciona un grupo válido.')
    return { ok: true, data: id }
  }

  return {
    async getSnapshot(): Promise<AppData> {
      const client = getClient()
      const [categories, warehouses, products, balances, movements, session] = await Promise.all([
        fetchAll<CategoryRow>((from, to) =>
          client.from('categories').select('id, name, parent_id').order('name').range(from, to),
        ),
        fetchAll<WarehouseRow>((from, to) =>
          client
            .from('warehouses')
            .select('id, code, name, is_active, is_default')
            .order('id')
            .range(from, to),
        ),
        fetchAll<ProductRow>((from, to) =>
          client.from('products').select(PRODUCT_COLUMNS).order('id').range(from, to),
        ),
        fetchAll<BalanceRow>((from, to) =>
          client
            .from('inventory_balances')
            .select('product_id, warehouse_id, quantity_on_hand')
            .order('product_id')
            .order('warehouse_id')
            .range(from, to),
        ),
        fetchAll<MovementRow>((from, to) =>
          client.from('inventory_movements').select(MOVEMENT_COLUMNS).order('id').range(from, to),
        ),
        client.auth.getSession(),
      ])

      const user = session.data.session?.user
      return {
        version: SNAPSHOT_VERSION,
        categories: categories.map(toCategory),
        warehouses: warehouses.filter((row) => row.is_active !== false).map(toWarehouse),
        products: products.map(toProduct),
        stock: balances.map(toStockRecord),
        movements: movements.map(toMovement),
        users: buildUsers(movements, user ? { id: user.id, email: user.email } : null),
      }
    },

    async createProduct(input): Promise<RepoResult<Product>> {
      const client = getClient()
      const normalized = normalizeProduct(input)
      const invalid = validateProduct(normalized)
      if (invalid) return fail('VALIDATION', invalid)

      const category = parseCategoryId(input)
      if (!category.ok) return category

      // El saldo inicial (quantity_on_hand = 0 en el almacén por defecto) lo crea el
      // trigger trg_products_init_balance en la misma transacción del INSERT:
      // el rol authenticated no tiene permiso de escritura sobre inventory_balances.
      const { data, error } = await client
        .from('products')
        .insert({
          sku: normalized.sku,
          name: normalized.name,
          unit_of_measure: normalized.unit,
          category_id: category.data,
          min_stock: normalized.minStock,
          sale_price: normalized.price,
          barcode: normalized.barcode,
          is_active: input.active ?? true,
        })
        .select(PRODUCT_COLUMNS)
        .single()

      if (error) return { ok: false, error: translateDbError(error) }
      return { ok: true, data: toProduct(data as unknown as ProductRow) }
    },

    async updateProduct(id, input): Promise<RepoResult<Product>> {
      const client = getClient()
      const productId = Number(id)
      if (!Number.isInteger(productId)) return fail('NOT_FOUND', 'El producto no existe.')

      const normalized = normalizeProduct(input)
      const invalid = validateProduct(normalized)
      if (invalid) return fail('VALIDATION', invalid)

      const category = parseCategoryId(input)
      if (!category.ok) return category

      // No se toca is_active: el estado activo/inactivo solo cambia con setProductActive.
      const { data, error } = await client
        .from('products')
        .update({
          sku: normalized.sku,
          name: normalized.name,
          unit_of_measure: normalized.unit,
          category_id: category.data,
          min_stock: normalized.minStock,
          sale_price: normalized.price,
          barcode: normalized.barcode,
        })
        .eq('id', productId)
        .select(PRODUCT_COLUMNS)
        .maybeSingle()

      if (error) return { ok: false, error: translateDbError(error) }
      if (!data) return fail('NOT_FOUND', 'El producto no existe.')
      return { ok: true, data: toProduct(data as unknown as ProductRow) }
    },

    async setProductActive(id, active): Promise<RepoResult<void>> {
      const client = getClient()
      const productId = Number(id)
      if (!Number.isInteger(productId)) return fail('NOT_FOUND', 'El producto no existe.')

      const { data, error } = await client
        .from('products')
        .update({ is_active: active })
        .eq('id', productId)
        .select('id')
        .maybeSingle()

      if (error) return { ok: false, error: translateDbError(error) }
      if (!data) return fail('NOT_FOUND', 'El producto no existe.')
      return { ok: true, data: undefined }
    },

    async createCategory(name): Promise<RepoResult<Category>> {
      const result = await getOrCreateCategory(getClient(), name)
      return result.ok ? { ok: true, data: toCategory(result.data) } : result
    },

    async registerMovement(input): Promise<RepoResult<MovementResult>> {
      const client = getClient()
      const productId = Number(input.productId)
      const quantity = Number(input.quantity)
      if (!Number.isInteger(productId)) return fail('NOT_FOUND', 'El producto no existe.')
      if (!Number.isFinite(quantity) || quantity <= 0) {
        return fail('VALIDATION', 'La cantidad debe ser mayor que cero.')
      }
      const warehouseId = input.warehouseId ? Number(input.warehouseId) : null
      const unitCost =
        input.unitCost === undefined || !Number.isFinite(input.unitCost) ? null : input.unitCost
      if (unitCost !== null && unitCost < 0) {
        return fail('VALIDATION', 'El costo unitario no puede ser negativo.')
      }

      const { data, error } = await client.rpc('register_inventory_movement', {
        p_product_id: productId,
        p_type: input.type,
        p_quantity: quantity,
        p_movement_date: input.movementDate,
        p_warehouse_id: warehouseId,
        p_observations: input.observations?.trim() || null,
        p_unit_cost: unitCost,
        p_reference_type: input.referenceType?.trim() || null,
      })

      if (error) return { ok: false, error: translateRpcError(error) }

      const payload = data as { movement?: MovementRow; stock?: number | string; status?: StockStatus } | null
      if (!payload?.movement || payload.stock === undefined || !payload.status) {
        return fail('UNKNOWN', 'Respuesta inesperada del servidor al registrar el movimiento.')
      }
      return {
        ok: true,
        data: {
          movement: toMovement(payload.movement),
          stock: Number(payload.stock),
          status: payload.status,
        },
      }
    },

    /** No aplica en Supabase: el reseteo de demo es exclusivo del adaptador local. */
    async resetDemo(): Promise<void> {},
  }
}

export const supabaseRepository: SupabaseInventoryRepository = createSupabaseRepository(getSupabase)
