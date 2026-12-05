import type { Movement, MovementType, Product, StockRecord, Unit } from '@/domain/types'

/**
 * Tipos de fila tal como los devolverá Supabase (snake_case).
 * Se mantienen aquí para que el resto de la app no dependa del proveedor.
 */
export interface ProductRow {
  id: string
  sku: string
  name: string
  brand: string | null
  category_id: string
  supplier_id: string | null
  unit: Unit
  cost: number | null
  price: number | null
  min_stock: number
  reorder_point: number | null
  reorder_qty: number | null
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
  reason: string | null
  reference: string | null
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
    brand: row.brand ?? undefined,
    categoryId: row.category_id,
    supplierId: row.supplier_id ?? undefined,
    unit: row.unit,
    cost: row.cost ?? undefined,
    price: row.price ?? undefined,
    minStock: row.min_stock,
    reorderPoint: row.reorder_point ?? undefined,
    reorderQty: row.reorder_qty ?? undefined,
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
    reason: row.reason ?? undefined,
    reference: row.reference ?? undefined,
    observations: row.observations ?? undefined,
    userId: row.created_by,
    movementDate: row.movement_date,
    createdAt: row.created_at,
  }
}
