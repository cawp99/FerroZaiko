import { describe, expect, it } from 'vitest'
import { createSeedData } from './seed'
import {
  getAlerts,
  getStatusCounts,
  getTodayStats,
  getRetailValuation,
  isCriticalStock,
} from '@/domain/selectors'

describe('createSeedData', () => {
  const data = createSeedData()

  it('genera los 1,248 SKUs con la distribución aprobada', () => {
    expect(data.products).toHaveLength(1248)
    const counts = data.products.reduce<Record<string, number>>((acc, product) => {
      acc[product.categoryId] = (acc[product.categoryId] ?? 0) + 1
      return acc
    }, {})
    expect(counts).toEqual({
      tornilleria: 486,
      plomeria: 318,
      pinturas: 302,
      herramientas: 100,
      construccion: 42,
    })
  })

  it('genera exactamente 7 alertas con los 3 estados lógicos', () => {
    const alerts = getAlerts(data.products, data.stock)
    expect(alerts).toHaveLength(7)
    const counts = getStatusCounts(data.products, data.stock)
    expect(counts.sin_stock).toBe(1)
    expect(counts.bajo).toBe(6)
    expect(counts.normal).toBe(1241)
    expect(alerts.map((product) => product.sku).sort()).toEqual([
      'CON-0115',
      'ELE-2031',
      'FER-1042',
      'PLM-0318',
      'PLM-0772',
      'PNT-0588',
      'TOR-0891',
    ])
  })

  it('mantiene 2 alertas en nivel crítico visual', () => {
    const stockMap = new Map(data.stock.map((record) => [record.productId, record.qty]))
    const alerts = getAlerts(data.products, data.stock)
    const critical = alerts.filter((product) =>
      isCriticalStock(stockMap.get(product.id) ?? 0, product.minStock),
    )
    expect(critical.map((product) => product.sku).sort()).toEqual(['FER-1042', 'TOR-0891'])
  })

  it('valoriza el inventario a precio de venta', () => {
    expect(getRetailValuation(data.products, data.stock)).toBeGreaterThan(0)
  })

  it('registra 18 ingresos, 64 salidas y 2 ajustes de hoy', () => {
    const stats = getTodayStats(data.movements)
    expect(stats.entradas.count).toBe(18)
    expect(stats.salidas.count).toBe(64)
    expect(stats.ajustes.count).toBe(2)
  })

  it('incluye las cinco categorías y un almacén por defecto', () => {
    expect(data.categories).toHaveLength(5)
    expect(data.categories.map((category) => category.id)).toEqual([
      'tornilleria',
      'plomeria',
      'pinturas',
      'herramientas',
      'construccion',
    ])
    expect(data.warehouses).toHaveLength(1)
    expect(data.warehouses[0]?.isDefault).toBe(true)
    expect(data.warehouses[0]?.id).toBe('wh-principal')
  })

  it('usa cantidades positivas y fechas de negocio en los movimientos', () => {
    for (const movement of data.movements) {
      expect(movement.quantity).toBeGreaterThan(0)
      expect(movement.movementDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(movement.warehouseId).toBe('wh-principal')
    }
  })

  it('es determinista entre ejecuciones', () => {
    const again = createSeedData()
    expect(again.products[0]).toEqual(data.products[0])
    expect(again.stock).toEqual(data.stock)
    expect(again.movements.length).toBe(data.movements.length)
  })
})
