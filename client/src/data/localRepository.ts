import { getStatus } from '@/domain/selectors'
import { localDateKey, movementDelta, signedQuantity } from '@/domain/movements'
import type {
  AppData,
  Movement,
  MovementInput,
  Product,
  ProductInput,
  StockRecord,
} from '@/domain/types'
import { createSeedData, SEED_VERSION_NUMBER } from './seed'
import { STORAGE_KEY, type InventoryRepository, type RepoResult } from './repository'

const SIMULATED_DELAY_MS = import.meta.env.MODE === 'test' ? 0 : 120

function delay(ms = SIMULATED_DELAY_MS): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

function isAppData(value: unknown): value is AppData {
  if (!value || typeof value !== 'object') return false
  const data = value as Partial<AppData>
  return (
    data.version === SEED_VERSION_NUMBER &&
    Array.isArray(data.categories) &&
    Array.isArray(data.warehouses) &&
    Array.isArray(data.products) &&
    Array.isArray(data.stock) &&
    Array.isArray(data.movements)
  )
}

function loadSnapshot(): AppData | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    return isAppData(parsed) ? parsed : null
  } catch {
    return null
  }
}

function saveSnapshot(data: AppData): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // Si el almacenamiento está lleno o bloqueado, la app sigue funcionando en memoria.
  }
}

function newId(prefix: string): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function nextFolio(movements: Movement[]): string {
  const highest = movements.reduce((max, movement) => {
    const match = /MOV-(\d+)/.exec(movement.folio)
    return match ? Math.max(max, Number(match[1])) : max
  }, 2000)
  return `MOV-${highest + 1}`
}

function defaultWarehouseId(data: AppData): string {
  return (
    data.warehouses.find((warehouse) => warehouse.isDefault)?.id ?? data.warehouses[0]?.id ?? ''
  )
}

function normalizeProductInput(input: ProductInput) {
  return {
    sku: input.sku.trim().toUpperCase(),
    name: input.name.trim(),
    unit: input.unit,
    categoryId: input.categoryId,
    minStock: input.minStock,
    brand: input.brand?.trim() || undefined,
    supplierId: input.supplierId?.trim() || undefined,
    cost: input.cost,
    price: input.price,
    reorderPoint: input.reorderPoint,
    reorderQty: input.reorderQty,
    barcode: input.barcode?.trim() || undefined,
    active: input.active ?? true,
  }
}

function validateProductInput(input: ReturnType<typeof normalizeProductInput>, data: AppData) {
  if (!input.sku) return { code: 'VALIDATION' as const, message: 'El código (SKU) es obligatorio.' }
  if (!input.name) return { code: 'VALIDATION' as const, message: 'El nombre es obligatorio.' }
  if (!data.categories.some((category) => category.id === input.categoryId)) {
    return { code: 'VALIDATION' as const, message: 'Selecciona un grupo válido.' }
  }
  if (!Number.isInteger(input.minStock) || input.minStock < 0) {
    return {
      code: 'VALIDATION' as const,
      message: 'El stock mínimo debe ser un entero mayor o igual a cero.',
    }
  }
  if (input.cost !== undefined && (!Number.isFinite(input.cost) || input.cost < 0)) {
    return { code: 'VALIDATION' as const, message: 'El costo no puede ser negativo.' }
  }
  if (input.price !== undefined && (!Number.isFinite(input.price) || input.price < 0)) {
    return { code: 'VALIDATION' as const, message: 'El precio no puede ser negativo.' }
  }
  return null
}

function buildProduct(id: string, input: ReturnType<typeof normalizeProductInput>): Product {
  return {
    id,
    sku: input.sku,
    name: input.name,
    unit: input.unit,
    categoryId: input.categoryId,
    minStock: input.minStock,
    brand: input.brand,
    supplierId: input.supplierId,
    cost: input.cost,
    price: input.price,
    reorderPoint: input.reorderPoint,
    reorderQty: input.reorderQty,
    barcode: input.barcode,
    active: input.active,
  }
}

function applyMovementToStock(
  stock: StockRecord[],
  productId: string,
  warehouseId: string,
  delta: number,
): StockRecord[] {
  const next = stock.map((record) => ({ ...record }))
  const ensure = (id: string): StockRecord => {
    let record = next.find((item) => item.productId === productId && item.warehouseId === id)
    if (!record) {
      record = { productId, warehouseId: id, qty: 0 }
      next.push(record)
    }
    return record
  }

  if (delta >= 0) {
    ensure(warehouseId).qty += delta
    return next
  }

  let remaining = Math.abs(delta)
  const candidates = [
    warehouseId,
    ...next
      .filter((record) => record.productId === productId && record.warehouseId !== warehouseId)
      .map((record) => record.warehouseId),
  ]
  for (const candidate of candidates) {
    if (remaining <= 0) break
    const record = ensure(candidate)
    const take = Math.min(record.qty, remaining)
    record.qty -= take
    remaining -= take
  }
  return next
}

export const localRepository: InventoryRepository = {
  async getSnapshot() {
    await delay()
    const stored = loadSnapshot()
    if (stored) return stored
    const seed = createSeedData()
    saveSnapshot(seed)
    return seed
  },

  async createProduct(input) {
    await delay()
    const data = loadSnapshot() ?? createSeedData()
    const normalized = normalizeProductInput(input)
    const validation = validateProductInput(normalized, data)
    if (validation) return { ok: false, error: validation }

    const duplicate = data.products.some(
      (product) => product.sku.toLowerCase() === normalized.sku.toLowerCase(),
    )
    if (duplicate) {
      return {
        ok: false,
        error: { code: 'DUPLICATE_SKU', message: 'Ya existe un producto con ese código (SKU).' },
      }
    }

    const warehouseId = defaultWarehouseId(data)
    if (!warehouseId) {
      return {
        ok: false,
        error: { code: 'VALIDATION', message: 'No hay un almacén configurado.' },
      }
    }

    const product = buildProduct(newId('p'), normalized)
    const nextData: AppData = {
      ...data,
      products: [...data.products, product],
      stock: [...data.stock, { productId: product.id, warehouseId, qty: 0 }],
    }
    saveSnapshot(nextData)
    return { ok: true, data: product }
  },

  async updateProduct(id, input) {
    await delay()
    const data = loadSnapshot() ?? createSeedData()
    const existing = data.products.find((product) => product.id === id)
    if (!existing) {
      return { ok: false, error: { code: 'NOT_FOUND', message: 'El producto no existe.' } }
    }

    const normalized = normalizeProductInput(input)
    const validation = validateProductInput(normalized, data)
    if (validation) return { ok: false, error: validation }

    const duplicate = data.products.some(
      (product) => product.id !== id && product.sku.toLowerCase() === normalized.sku.toLowerCase(),
    )
    if (duplicate) {
      return {
        ok: false,
        error: { code: 'DUPLICATE_SKU', message: 'Ya existe un producto con ese código (SKU).' },
      }
    }

    const product: Product = { ...buildProduct(id, normalized), active: existing.active }
    const nextData: AppData = {
      ...data,
      products: data.products.map((item) => (item.id === id ? product : item)),
    }
    saveSnapshot(nextData)
    return { ok: true, data: product }
  },

  async setProductActive(id, active) {
    await delay()
    const data = loadSnapshot() ?? createSeedData()
    if (!data.products.some((product) => product.id === id)) {
      return { ok: false, error: { code: 'NOT_FOUND', message: 'El producto no existe.' } }
    }
    const nextData: AppData = {
      ...data,
      products: data.products.map((product) =>
        product.id === id ? { ...product, active } : product,
      ),
    }
    saveSnapshot(nextData)
    return { ok: true, data: undefined }
  },

  async registerMovement(input: MovementInput) {
    await delay()
    const data = loadSnapshot() ?? createSeedData()
    const product = data.products.find((item) => item.id === input.productId)
    if (!product) {
      return { ok: false, error: { code: 'NOT_FOUND', message: 'El producto no existe.' } }
    }
    if (!product.active) {
      return {
        ok: false,
        error: { code: 'INACTIVE_PRODUCT', message: 'El producto está inactivo.' },
      }
    }

    const quantity = Number(input.quantity)
    if (!Number.isFinite(quantity) || quantity <= 0) {
      return {
        ok: false,
        error: { code: 'VALIDATION', message: 'La cantidad debe ser mayor que cero.' },
      }
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.movementDate)) {
      return {
        ok: false,
        error: { code: 'VALIDATION', message: 'La fecha del movimiento no es válida.' },
      }
    }
    if (input.movementDate > localDateKey()) {
      return {
        ok: false,
        error: { code: 'VALIDATION', message: 'La fecha del movimiento no puede ser futura.' },
      }
    }

    const warehouseId = input.warehouseId || defaultWarehouseId(data)
    if (!warehouseId) {
      return {
        ok: false,
        error: { code: 'VALIDATION', message: 'No hay un almacén configurado.' },
      }
    }

    const delta = movementDelta(input.type, quantity)
    const currentTotal = data.stock
      .filter((record) => record.productId === product.id)
      .reduce((total, record) => total + record.qty, 0)
    if (currentTotal + delta < 0) {
      return {
        ok: false,
        error: {
          code: 'INSUFFICIENT_STOCK',
          message: `No hay existencias suficientes. Disponibles: ${currentTotal}.`,
        },
      }
    }

    const movement: Movement = {
      id: newId('mov'),
      folio: nextFolio(data.movements),
      productId: product.id,
      type: input.type,
      quantity,
      warehouseId,
      reason: input.reason?.trim() || undefined,
      reference: input.reference?.trim() || undefined,
      observations: input.observations?.trim() || undefined,
      userId: input.userId ?? data.users[0]?.id ?? 'demo',
      movementDate: input.movementDate,
      createdAt: new Date().toISOString(),
    }

    const stock = applyMovementToStock(data.stock, product.id, warehouseId, delta)
    const nextData: AppData = {
      ...data,
      stock,
      movements: [...data.movements, movement],
    }
    saveSnapshot(nextData)

    const newTotal = stock
      .filter((record) => record.productId === product.id)
      .reduce((total, record) => total + record.qty, 0)
    return {
      ok: true,
      data: {
        movement,
        stock: newTotal,
        status: getStatus(newTotal, product.minStock),
      },
    }
  },

  async resetDemo() {
    await delay()
    if (typeof window !== 'undefined') window.localStorage.removeItem(STORAGE_KEY)
  },
}

export type { InventoryRepository, RepoResult }
export { signedQuantity }
