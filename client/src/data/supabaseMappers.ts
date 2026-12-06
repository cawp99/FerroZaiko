import {
  UNIT_IDS,
  type Category,
  type Movement,
  type MovementType,
  type Product,
  type StockRecord,
  type StockStatus,
  type Unit,
  type Warehouse,
} from '@/domain/types'

/**
 * Filas tal como las devuelve Supabase (esquema real de `server/supabase/migrations`).
 * Los ids son `bigint` en Postgres; el dominio los trata como strings opacos.
 * `numeric` puede llegar como number o string según el cliente: se normaliza con Number().
 */
export interface CategoryRow {
  id: number
  name: string
}

export interface WarehouseRow {
  id: number
  code: string
  name: string | null
  is_active: boolean | null
  is_default: boolean
}

export interface ProductRow {
  id: number
  sku: string | null
  name: string | null
  barcode: string | null
  category_id: number
  unit_of_measure: string | null
  min_stock: number | string
  is_active: boolean
}

export interface BalanceRow {
  product_id: number
  warehouse_id: number
  quantity_on_hand: number | string
}

export interface MovementRow {
  id: number
  folio: string | null
  product_id: number
  warehouse_id: number | null
  movement_type: string | null
  quantity: number | string
  stock_after?: number | string | null
  observations: string | null
  created_by: string | null
  /** timestamptz. La fecha de negocio se guarda a mediodía UTC. */
  movement_date: string
  created_at: string | null
}

/** Fila de la vista `v_inventory_status`. */
export interface InventoryStatusRow {
  id: number
  sku: string | null
  name: string | null
  unit_of_measure: string | null
  category_id: number
  category_name: string
  min_stock: number | string
  quantity_on_hand: number | string
  status: StockStatus
  is_active: boolean
}

export function toUnit(value: string | null | undefined): Unit {
  const normalized = value?.trim().toLowerCase()
  return (UNIT_IDS as readonly string[]).includes(normalized ?? '')
    ? (normalized as Unit)
    : 'pieza'
}

/**
 * Fecha de negocio (YYYY-MM-DD) de un `movement_date`. La RPC guarda la fecha a
 * mediodía UTC, así que el día UTC es siempre el día de negocio.
 */
export function toBusinessDate(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? value.slice(0, 10) : parsed.toISOString().slice(0, 10)
}

export function toCategory(row: CategoryRow): Category {
  return { id: String(row.id), name: row.name }
}

export function toWarehouse(row: WarehouseRow): Warehouse {
  return { id: String(row.id), name: row.name ?? row.code, isDefault: row.is_default }
}

export function toProduct(row: ProductRow): Product {
  return {
    id: String(row.id),
    sku: row.sku ?? '',
    name: row.name ?? '',
    barcode: row.barcode ?? undefined,
    categoryId: String(row.category_id),
    unit: toUnit(row.unit_of_measure),
    minStock: Number(row.min_stock),
    active: row.is_active,
  }
}

export function toStockRecord(row: BalanceRow): StockRecord {
  return {
    productId: String(row.product_id),
    warehouseId: String(row.warehouse_id),
    qty: Number(row.quantity_on_hand),
  }
}

export function toMovement(row: MovementRow): Movement {
  return {
    id: String(row.id),
    folio: row.folio ?? `MOV-${row.id}`,
    productId: String(row.product_id),
    type: row.movement_type as MovementType,
    quantity: Number(row.quantity),
    warehouseId: row.warehouse_id === null ? '' : String(row.warehouse_id),
    observations: row.observations ?? undefined,
    userId: row.created_by ?? '',
    movementDate: toBusinessDate(row.movement_date),
    createdAt: row.created_at ?? row.movement_date,
  }
}

export interface InventoryStatusItem {
  productId: string
  sku: string
  name: string
  unit: Unit
  categoryId: string
  categoryName: string
  minStock: number
  qty: number
  status: StockStatus
  active: boolean
}

export function toInventoryStatus(row: InventoryStatusRow): InventoryStatusItem {
  return {
    productId: String(row.id),
    sku: row.sku ?? '',
    name: row.name ?? '',
    unit: toUnit(row.unit_of_measure),
    categoryId: String(row.category_id),
    categoryName: row.category_name,
    minStock: Number(row.min_stock),
    qty: Number(row.quantity_on_hand),
    status: row.status,
    active: row.is_active,
  }
}
