import { beforeEach, describe, expect, it } from 'vitest'
import { useInventoryStore } from './useInventoryStore'
import { buildKardex, getAlerts, getStatusForProduct, getStockMap } from '@/domain/selectors'
import { localDateKey } from '@/domain/movements'

const today = () => localDateKey()

beforeEach(async () => {
  await useInventoryStore.getState().resetDemo()
})

describe('useInventoryStore.createMovement', () => {
  it('registra una entrada y actualiza stock, estado y alertas', async () => {
    const before = useInventoryStore.getState().data
    const product = before.products.find((item) => item.sku === 'FER-1042')!
    expect(getStockMap(before.stock).get(product.id)).toBe(2)
    expect(getStatusForProduct(product, getStockMap(before.stock))).toBe('bajo')
    expect(getAlerts(before.products, before.stock)).toHaveLength(7)

    const result = await useInventoryStore.getState().createMovement({
      productId: product.id,
      type: 'ingreso',
      quantity: 10,
      movementDate: today(),
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.movement.quantity).toBe(10)
    expect(result.data.movement.folio).toMatch(/^MOV-\d+$/)
    expect(result.data.stock).toBe(12)

    const after = useInventoryStore.getState().data
    const stockMap = getStockMap(after.stock)
    expect(stockMap.get(product.id)).toBe(12)
    expect(getStatusForProduct(product, stockMap)).toBe('normal')
    expect(getAlerts(after.products, after.stock)).toHaveLength(6)
    expect(after.movements.at(-1)?.productId).toBe(product.id)

    const kardex = buildKardex(product, after.movements, 12)
    expect(kardex.at(-1)?.balance).toBe(12)
  })

  it('rechaza salidas que dejarían existencias negativas', async () => {
    const before = useInventoryStore.getState().data
    const product = before.products.find((item) => item.sku === 'FER-1042')!
    const result = await useInventoryStore.getState().createMovement({
      productId: product.id,
      type: 'salida',
      quantity: 99,
      movementDate: today(),
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('INSUFFICIENT_STOCK')
    expect(getStockMap(useInventoryStore.getState().data.stock).get(product.id)).toBe(2)
  })

  it('aplica ajustes negativos y descuenta del almacén', async () => {
    const product = useInventoryStore
      .getState()
      .data.products.find((item) => item.sku === 'PLM-0204')!
    const result = await useInventoryStore.getState().createMovement({
      productId: product.id,
      type: 'ajuste_negativo',
      quantity: 4,
      movementDate: today(),
    })
    expect(result.ok).toBe(true)
    const after = useInventoryStore.getState().data
    expect(getStockMap(after.stock).get(product.id)).toBe(50)
    expect(after.stock.reduce((total, record) => total + record.qty, 0)).toBeGreaterThan(0)
  })

  it('rechaza cantidades inválidas y productos inexistentes', async () => {
    const missing = await useInventoryStore.getState().createMovement({
      productId: 'p-no-existe',
      type: 'ingreso',
      quantity: 1,
      movementDate: today(),
    })
    expect(missing.ok).toBe(false)

    const product = useInventoryStore.getState().data.products[0]!
    const invalid = await useInventoryStore.getState().createMovement({
      productId: product.id,
      type: 'salida',
      quantity: 0,
      movementDate: today(),
    })
    expect(invalid.ok).toBe(false)
  })
})

describe('useInventoryStore.createCategory', () => {
  it('crea el grupo y lo agrega al snapshot en memoria', async () => {
    const result = await useInventoryStore.getState().createCategory('Grupo de prueba')
    expect(result.ok).toBe(true)
    if (!result.ok) return

    const categories = useInventoryStore.getState().data.categories
    expect(categories.some((category) => category.id === result.data.id)).toBe(true)
    expect(categories.find((category) => category.id === result.data.id)?.name).toBe(
      'Grupo de prueba',
    )
  })
})

describe('useInventoryStore.loadKpis', () => {
  it('carga los KPIs locales alineados con el snapshot', async () => {
    await useInventoryStore.getState().loadKpis()
    const state = useInventoryStore.getState()
    expect(state.kpisError).toBeNull()
    expect(state.kpis).not.toBeNull()
    expect(state.kpis?.totalProducts).toBe(
      state.data.products.filter((product) => product.active).length,
    )
    expect(state.kpis?.totalMovements).toBe(state.data.movements.length)
  })
})

describe('useInventoryStore.deleteProduct', () => {
  it('da de baja el producto del catálogo activo', async () => {
    const product = useInventoryStore
      .getState()
      .data.products.find((item) => item.active)!
    const result = await useInventoryStore.getState().deleteProduct(product.id)
    expect(result.ok).toBe(true)

    const after = useInventoryStore.getState().data.products.find((item) => item.id === product.id)
    expect(after?.active).toBe(false)
    expect(
      useInventoryStore.getState().data.products.find((item) => item.id === product.id && item.active),
    ).toBeUndefined()
  })
})

describe('useInventoryStore.saveProduct', () => {  it('crea un producto con stock cero y evita SKUs duplicados', async () => {
    const result = await useInventoryStore.getState().saveProduct({
      sku: 'NEW-001',
      name: 'Producto nuevo de prueba',
      categoryId: 'herramientas',
      unit: 'pieza',
      minStock: 3,
      barcode: '7509999999999',
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return

    const after = useInventoryStore.getState().data
    expect(after.products.some((item) => item.sku === 'NEW-001')).toBe(true)
    expect(
      after.stock
        .filter((record) => record.productId === result.data.id)
        .every((record) => record.qty === 0),
    ).toBe(true)

    const duplicate = await useInventoryStore.getState().saveProduct({
      sku: 'NEW-001',
      name: 'Duplicado',
      categoryId: 'herramientas',
      unit: 'pieza',
      minStock: 1,
    })
    expect(duplicate.ok).toBe(false)
  })
})
