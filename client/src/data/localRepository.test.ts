import { beforeEach, describe, expect, it } from 'vitest'
import { localRepository } from './localRepository'
import { STORAGE_KEY } from './repository'
import { localDateKey } from '@/domain/movements'
import { getStatusForProduct, getStockMap } from '@/domain/selectors'

beforeEach(async () => {
  await localRepository.resetDemo()
})

describe('localRepository (contrato de datos)', () => {
  it('devuelve un snapshot estable y persiste cambios', async () => {
    const first = await localRepository.getSnapshot()
    expect(first.warehouses).toHaveLength(1)
    expect(first.products).toHaveLength(1248)
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull()

    const second = await localRepository.getSnapshot()
    expect(second).toEqual(first)
  })

  it('crea grupos de forma idempotente sin distinguir mayúsculas', async () => {
    const first = await localRepository.createCategory('  Jardinería ')
    expect(first.ok).toBe(true)
    if (!first.ok) return
    expect(first.data.name).toBe('Jardinería')

    const again = await localRepository.createCategory('jardinería')
    expect(again.ok).toBe(true)
    if (!again.ok) return
    expect(again.data.id).toBe(first.data.id)

    const snapshot = await localRepository.getSnapshot()
    expect(
      snapshot.categories.filter(
        (category) => category.name.toLowerCase() === 'jardinería',
      ),
    ).toHaveLength(1)
  })

  it('rechaza grupos sin nombre', async () => {
    const result = await localRepository.createCategory('   ')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('VALIDATION')
  })

  it('calcula los KPIs del dashboard desde el snapshot local', async () => {
    const snapshot = await localRepository.getSnapshot()
    const result = await localRepository.getDashboardKpis()
    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.data.totalProducts).toBe(
      snapshot.products.filter((product) => product.active).length,
    )
    expect(result.data.totalMovements).toBe(snapshot.movements.length)
    expect(result.data.outOfStock).toBe(1)
    expect(result.data.lowStock).toBe(6)
  })

  it('crea un producto con stock cero en el almacén por defecto', async () => {
    const result = await localRepository.createProduct({
      sku: 'ctr-001',
      name: 'Producto de contrato',
      categoryId: 'herramientas',
      unit: 'pieza',
      minStock: 2,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.sku).toBe('CTR-001')

    const snapshot = await localRepository.getSnapshot()
    const stock = snapshot.stock.find((record) => record.productId === result.data.id)
    expect(stock?.warehouseId).toBe('wh-principal')
    expect(stock?.qty).toBe(0)
  })

  it('rechaza SKUs duplicados sin importar mayúsculas', async () => {
    const result = await localRepository.createProduct({
      sku: 'fer-1042',
      name: 'Duplicado',
      categoryId: 'herramientas',
      unit: 'pieza',
      minStock: 1,
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('DUPLICATE_SKU')
  })

  it('actualiza y desactiva un producto', async () => {
    const snapshot = await localRepository.getSnapshot()
    const product = snapshot.products.find((item) => item.sku === 'FER-1042')!
    const update = await localRepository.updateProduct(product.id, {
      sku: product.sku,
      name: 'Taladro actualizado',
      categoryId: product.categoryId,
      unit: product.unit,
      minStock: product.minStock,
    })
    expect(update.ok).toBe(true)

    const deactivate = await localRepository.setProductActive(product.id, false)
    expect(deactivate.ok).toBe(true)

    const after = await localRepository.getSnapshot()
    const saved = after.products.find((item) => item.id === product.id)!
    expect(saved.name).toBe('Taladro actualizado')
    expect(saved.active).toBe(false)
  })

  it('registra un ingreso con cantidad positiva y actualiza el saldo', async () => {
    const before = await localRepository.getSnapshot()
    const product = before.products.find((item) => item.sku === 'FER-1042')!
    expect(getStockMap(before.stock).get(product.id)).toBe(2)

    const result = await localRepository.registerMovement({
      productId: product.id,
      type: 'ingreso',
      quantity: 10,
      movementDate: localDateKey(),
      referenceType: 'Factura Prov. #4412',
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.data.movement.quantity).toBe(10)
    expect(result.data.movement.movementDate).toBe(localDateKey())
    expect(result.data.stock).toBe(12)
    expect(result.data.status).toBe('normal')

    const after = await localRepository.getSnapshot()
    const stockMap = getStockMap(after.stock)
    expect(stockMap.get(product.id)).toBe(12)
    expect(getStatusForProduct(product, stockMap)).toBe('normal')
  })

  it('rechaza salidas sin existencia suficiente', async () => {
    const before = await localRepository.getSnapshot()
    const product = before.products.find((item) => item.sku === 'FER-1042')!
    const result = await localRepository.registerMovement({
      productId: product.id,
      type: 'salida',
      quantity: 99,
      movementDate: localDateKey(),
      referenceType: 'Ticket mostrador #1',
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('INSUFFICIENT_STOCK')

    const after = await localRepository.getSnapshot()
    expect(getStockMap(after.stock).get(product.id)).toBe(2)
  })

  it('rechaza cantidades no positivas y fechas futuras', async () => {
    const before = await localRepository.getSnapshot()
    const product = before.products[0]!

    const zero = await localRepository.registerMovement({
      productId: product.id,
      type: 'ingreso',
      quantity: 0,
      movementDate: localDateKey(),
    })
    expect(zero.ok).toBe(false)

    const future = new Date()
    future.setDate(future.getDate() + 1)
    const futureResult = await localRepository.registerMovement({
      productId: product.id,
      type: 'ingreso',
      quantity: 1,
      movementDate: localDateKey(future),
    })
    expect(futureResult.ok).toBe(false)
  })
})
