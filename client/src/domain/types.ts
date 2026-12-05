export const CATEGORY_IDS = [
  'tornilleria',
  'plomeria',
  'pinturas',
  'herramientas',
  'construccion',
] as const

/** Identificadores usados por el seed de demostración. La UI debe tratar las categorías como dinámicas. */
export type SeedCategoryId = (typeof CATEGORY_IDS)[number]

export const UNIT_IDS = ['pieza', 'caja', 'bulto', 'tramo', 'cubeta', 'metro'] as const

export type Unit = (typeof UNIT_IDS)[number]

export const MOVEMENT_TYPES = ['ingreso', 'salida', 'ajuste_positivo', 'ajuste_negativo'] as const

export type MovementType = (typeof MOVEMENT_TYPES)[number]

export const STOCK_STATUSES = ['sin_stock', 'bajo', 'normal'] as const

export type StockStatus = (typeof STOCK_STATUSES)[number]

export type UserRole = 'dueno' | 'almacen' | 'mostrador'

export interface Category {
  id: string
  name: string
}

export interface Supplier {
  id: string
  name: string
  leadTimeDays: number
  contact?: string
}

export interface Warehouse {
  id: string
  name: string
  isDefault: boolean
}

export interface Product {
  id: string
  sku: string
  name: string
  brand?: string
  categoryId: string
  supplierId?: string
  unit: Unit
  cost?: number
  price?: number
  minStock: number
  reorderPoint?: number
  reorderQty?: number
  barcode?: string
  active: boolean
}

export interface StockRecord {
  productId: string
  warehouseId: string
  qty: number
}

export interface Movement {
  id: string
  folio: string
  productId: string
  type: MovementType
  /** Cantidad siempre positiva. El signo se deriva del tipo. */
  quantity: number
  warehouseId: string
  reason?: string
  reference?: string
  observations?: string
  userId: string
  /** Fecha de negocio en formato YYYY-MM-DD. */
  movementDate: string
  /** Marca de tiempo de auditoría. */
  createdAt: string
}

export interface User {
  id: string
  name: string
  role: UserRole
  initials: string
}

export interface AppData {
  version: number
  categories: Category[]
  suppliers: Supplier[]
  warehouses: Warehouse[]
  products: Product[]
  stock: StockRecord[]
  movements: Movement[]
  users: User[]
}

export interface MovementInput {
  productId: string
  type: MovementType
  /** Cantidad capturada, siempre positiva. */
  quantity: number
  /** Fecha de negocio en formato YYYY-MM-DD. */
  movementDate: string
  warehouseId?: string
  reason?: string
  reference?: string
  observations?: string
  userId?: string
}

export interface ProductInput {
  sku: string
  name: string
  unit: Unit
  categoryId: string
  minStock: number
  brand?: string
  supplierId?: string
  cost?: number
  price?: number
  reorderPoint?: number
  reorderQty?: number
  barcode?: string
  active?: boolean
}

export interface MovementResult {
  movement: Movement
  stock: number
  status: StockStatus
}

export interface KardexRow {
  movement: Movement
  signedQty: number
  balance: number
}
