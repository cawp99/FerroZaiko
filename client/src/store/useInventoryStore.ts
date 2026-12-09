import { create } from 'zustand'
import { movementDelta } from '@/domain/movements'
import type {
  AppData,
  Category,
  Movement,
  MovementInput,
  MovementResult,
  Product,
  ProductInput,
  StockRecord,
} from '@/domain/types'
import { localRepository } from '@/data/localRepository'
import { supabaseRepository } from '@/data/supabaseRepository'
import { ensureDevSession, isSupabaseDataSource } from '@/lib/supabase'
import type { DashboardKpis, InventoryRepository, RepoResult } from '@/data/repository'

type LoadStatus = 'idle' | 'loading' | 'ready' | 'error'

interface InventoryState {
  data: AppData
  status: LoadStatus
  error: string | null
  isRefreshing: boolean
  /** KPIs del dashboard; `null` significa que se usan los cálculos locales. */
  kpis: DashboardKpis | null
  kpisError: string | null
  initialize: () => Promise<void>
  refresh: () => Promise<void>
  loadKpis: () => Promise<void>
  resetDemo: () => Promise<void>
  createCategory: (name: string) => Promise<RepoResult<Category>>
  createMovement: (input: MovementInput) => Promise<RepoResult<MovementResult>>
  saveProduct: (input: ProductInput, id?: string) => Promise<RepoResult<Product>>
  toggleProductActive: (productId: string) => Promise<RepoResult<void>>
  deleteProduct: (productId: string) => Promise<RepoResult<void>>
}

const USE_SUPABASE = isSupabaseDataSource
const repository: InventoryRepository = USE_SUPABASE ? supabaseRepository : localRepository

async function prepareRepository(): Promise<void> {
  if (USE_SUPABASE) await ensureDevSession()
}

/** Estado inicial vacío: nunca se muestran datos de demostración hasta que el repositorio responda. */
function createEmptyData(): AppData {
  return {
    version: 0,
    categories: [],
    warehouses: [],
    products: [],
    stock: [],
    movements: [],
    users: [],
  }
}

function defaultWarehouseId(data: AppData): string {
  return (
    data.warehouses.find((warehouse) => warehouse.isDefault)?.id ?? data.warehouses[0]?.id ?? ''
  )
}

function applyStockDelta(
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

function appendMovement(data: AppData, movement: Movement): AppData {
  const warehouseId = movement.warehouseId || defaultWarehouseId(data)
  return {
    ...data,
    stock: applyStockDelta(
      data.stock,
      movement.productId,
      warehouseId,
      movementDelta(movement.type, movement.quantity),
    ),
    movements: [...data.movements, movement],
  }
}

export const useInventoryStore = create<InventoryState>((set, get) => ({
  data: createEmptyData(),
  status: 'idle',
  error: null,
  isRefreshing: false,
  kpis: null,
  kpisError: null,

  initialize: async () => {
    const state = get()
    if (state.status === 'loading' || state.status === 'ready') return
    set({ status: 'loading', error: null })
    try {
      await prepareRepository()
      const data = await repository.getSnapshot()
      set({ data, status: 'ready', error: null })
    } catch (error) {
      const detail = error instanceof Error ? error.message : ''
      set({
        status: 'error',
        error: detail
          ? `No se pudieron cargar los datos: ${detail}`
          : 'No se pudieron cargar los datos.',
      })
    }
  },

  refresh: async () => {
    if (get().isRefreshing) return
    set({ isRefreshing: true })
    try {
      await prepareRepository()
      const data = await repository.getSnapshot()
      set({ data, status: 'ready', error: null })
    } catch (error) {
      const detail = error instanceof Error ? error.message : ''
      set({ error: detail ? `No se pudieron actualizar los datos: ${detail}` : 'No se pudieron actualizar los datos.' })
    } finally {
      set({ isRefreshing: false })
    }
  },

  loadKpis: async () => {
    try {
      await prepareRepository()
      const result = await repository.getDashboardKpis()
      if (result.ok) {
        set({ kpis: result.data, kpisError: null })
      } else {
        set({ kpis: null, kpisError: result.error.message })
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : ''
      set({
        kpis: null,
        kpisError: detail || 'No se pudieron cargar los KPIs del servidor.',
      })
    }
  },

  resetDemo: async () => {
    set({ status: 'loading', error: null })
    try {
      await repository.resetDemo()
      const data = await repository.getSnapshot()
      set({ data, status: 'ready', error: null })
      await get().loadKpis()
    } catch {
      set({ status: 'error', error: 'No se pudieron restablecer los datos.' })
    }
  },

  createCategory: async (name) => {
    const result = await repository.createCategory(name)
    if (!result.ok) return result

    const data = get().data
    if (!data.categories.some((category) => category.id === result.data.id)) {
      set({ data: { ...data, categories: [...data.categories, result.data] } })
    }
    return result
  },

  createMovement: async (input) => {
    const result = await repository.registerMovement(input)
    if (result.ok) {
      set({ data: appendMovement(get().data, result.data.movement) })
    }
    return result
  },

  saveProduct: async (input, id) => {
    const result = id
      ? await repository.updateProduct(id, input)
      : await repository.createProduct(input)
    if (!result.ok) return result

    const data = get().data
    if (id) {
      set({
        data: {
          ...data,
          products: data.products.map((product) =>
            product.id === result.data.id ? result.data : product,
          ),
        },
      })
    } else {
      const warehouseId = defaultWarehouseId(data)
      set({
        data: {
          ...data,
          products: [...data.products, result.data],
          stock: [...data.stock, { productId: result.data.id, warehouseId, qty: 0 }],
        },
      })
    }
    return result
  },

  toggleProductActive: async (productId) => {
    const product = get().data.products.find((item) => item.id === productId)
    if (!product) {
      return { ok: false, error: { code: 'NOT_FOUND', message: 'El producto no existe.' } }
    }
    const result = await repository.setProductActive(productId, !product.active)
    if (result.ok) {
      set({
        data: {
          ...get().data,
          products: get().data.products.map((item) =>
            item.id === productId ? { ...item, active: !item.active } : item,
          ),
        },
      })
    }
    return result
  },

  /**
   * "Elimina" un producto del catálogo activo. El backend solo permite bajas
   * lógicas (is_active = false), así que se conserva el historial asociado.
   */
  deleteProduct: async (productId) => {
    const result = await repository.setProductActive(productId, false)
    if (result.ok) {
      set({
        data: {
          ...get().data,
          products: get().data.products.map((item) =>
            item.id === productId ? { ...item, active: false } : item,
          ),
        },
      })
      await get().loadKpis()
    }
    return result
  },
}))
