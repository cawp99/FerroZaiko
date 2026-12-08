import type { Movement, MovementType, Product, StockRecord, Unit } from '@/domain/types'

/**
 * Tipos de fila tal como los devolverá Supabase (snake_case).
 * Se mantienen aquí para que el resto de la app no dependa del proveedor.
 */
export interface ProductRow {
  id: string
  sku: string
  name: string
  category_id: string
  unit: Unit
  sale_price: number | null
  min_stock: number
  barcode: string | null
  active: boolean
}

export interface BalanceRow {
  product_id: string
  warehouse_id: string
  stock: number
}

export interface MovementRow {
  id: string
  folio: string
  product_id: string
  type: MovementType
  quantity: number
  warehouse_id: string
  unit_cost: number | null
  reference_type: string | null
  observations: string | null
  created_by: string
  movement_date: string
  created_at: string
}

export function toProduct(row: ProductRow): Product {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    categoryId: row.category_id,
    unit: row.unit,
    price: row.sale_price ?? undefined,
    minStock: row.min_stock,
    barcode: row.barcode ?? undefined,
    active: row.active,
  }
}

export function toStockRecord(row: BalanceRow): StockRecord {
  return {
    productId: row.product_id,
    warehouseId: row.warehouse_id,
    qty: row.stock,
  }
}

export function toMovement(row: MovementRow): Movement {
  return {
    id: row.id,
    folio: row.folio,
    productId: row.product_id,
    type: row.type,
    quantity: row.quantity,
    warehouseId: row.warehouse_id,
    unitCost: row.unit_cost ?? undefined,
    referenceType: row.reference_type ?? undefined,
    observations: row.observations ?? undefined,
    userId: row.created_by,
    movementDate: row.movement_date,
    createdAt: row.created_at,
  }
}
