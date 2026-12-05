import { describe, expect, it } from 'vitest'
import type { Movement, MovementType, Product } from './types'
import {
  buildKardex,
  getDailyFlow,
  getMovementsInRange,
  getStatus,
  getStatusForProduct,
  searchProducts,
  sortMovementsNewestFirst,
} from './selectors'
import { localDateKey } from './movements'

/** Fecha fija para que las pruebas no dependan del día en que se ejecutan. */
const BASE_DATE = new Date(2026, 11, 4, 12, 0, 0)

function product(overrides: Partial<Product> = {}): Product {
  return {
    id: 'p-test',
    sku: 'TST-001',
    name: 'Producto de prueba',
    brand: 'Genérico',
    categoryId: 'tornilleria',
    supplierId: 'sup-truper',
    unit: 'pieza',
    cost: 10,
    price: 15,
    minStock: 10,
    reorderPoint: 15,
    reorderQty: 30,
    barcode: '750000000001',
    active: true,
    ...overrides,
  }
}

function movement(
  id: string,
  quantity: number,
  daysAgo: number,
  type: MovementType = 'ingreso',
): Movement {
  const createdAt = new Date(BASE_DATE)
  createdAt.setDate(createdAt.getDate() - daysAgo)
  return {
    id,
    folio: `MOV-${id}`,
    productId: 'p-test',
    type,
    quantity: Math.abs(quantity),
    warehouseId: 'wh-principal',
    reason: 'Prueba',
    userId: 'u-carlos',
    movementDate: localDateKey(createdAt),
    createdAt: createdAt.toISOString(),
  }
}

describe('getStatus', () => {
  it('marca sin stock con existencia cero o negativa', () => {
    expect(getStatus(0, 10)).toBe('sin_stock')
    expect(getStatus(-2, 10)).toBe('sin_stock')
  })

  it('marca bajo con existencia mayor a cero y hasta el mínimo', () => {
    expect(getStatus(1, 10)).toBe('bajo')
    expect(getStatus(5, 10)).toBe('bajo')
    expect(getStatus(9, 10)).toBe('bajo')
    expect(getStatus(10, 10)).toBe('bajo')
  })

  it('marca normal por encima del mínimo', () => {
    expect(getStatus(11, 10)).toBe('normal')
    expect(getStatus(100, 10)).toBe('normal')
  })

  it('trata el mínimo cero como normal si hay existencia', () => {
    expect(getStatus(1, 0)).toBe('normal')
  })
})

describe('getStatusForProduct', () => {
  it('usa la existencia acumulada del producto', () => {
    const item = product({ minStock: 10 })
    expect(getStatusForProduct(item, new Map([[item.id, 0]]))).toBe('sin_stock')
    expect(getStatusForProduct(item, new Map([[item.id, 4]]))).toBe('bajo')
    expect(getStatusForProduct(item, new Map([[item.id, 10]]))).toBe('bajo')
    expect(getStatusForProduct(item, new Map([[item.id, 11]]))).toBe('normal')
  })
})

describe('searchProducts', () => {
  const taladro = product({
    id: 'p-taladro',
    sku: 'FER-1042',
    name: 'Taladro Percutor 1/2"',
    barcode: '750100000042',
  })
  const tornillo = product({
    id: 'p-tornillo',
    sku: 'TOR-0891',
    name: 'Tornillo hexagonal',
    barcode: '750200000891',
    active: false,
  })
  const products = [taladro, tornillo]

  it('prioriza la coincidencia exacta por SKU', () => {
    expect(searchProducts(products, 'fer-1042')).toEqual([taladro])
    expect(searchProducts(products, '  FER-1042  ')).toEqual([taladro])
  })

  it('encuentra por código de barras, prefijo y nombre', () => {
    expect(searchProducts(products, '750100000042')).toEqual([taladro])
    expect(searchProducts(products, 'TOR-08')).toEqual([tornillo])
    expect(searchProducts(products, 'taladro')).toEqual([taladro])
  })

  it('deja al final los productos inactivos y devuelve vacío sin término', () => {
    expect(searchProducts(products, '750')).toEqual([taladro, tornillo])
    expect(searchProducts(products, '   ')).toEqual([])
    expect(searchProducts(products, 'no-existe')).toEqual([])
  })
})

describe('getMovementsInRange', () => {
  const movements = [
    { ...movement('m1', 5, 0), movementDate: '2026-12-01', createdAt: '2026-12-01T16:00:00.000Z' },
    { ...movement('m2', 5, 0), movementDate: '2026-12-04', createdAt: '2026-12-04T16:00:00.000Z' },
    { ...movement('m3', 5, 0), movementDate: '2026-12-05', createdAt: '2026-12-05T16:00:00.000Z' },
  ]

  it('incluye las fechas desde y hasta, y excluye el resto', () => {
    expect(getMovementsInRange(movements, '2026-12-01', '2026-12-04').map((m) => m.id)).toEqual([
      'm1',
      'm2',
    ])
  })

  it('incluye el movimiento de hoy al consultar hasta la fecha actual', () => {
    expect(getMovementsInRange(movements, '2026-12-05', '2026-12-05')).toHaveLength(1)
  })

  it('devuelve vacío si falta una fecha o el rango está invertido', () => {
    expect(getMovementsInRange(movements, '', '2026-12-04')).toEqual([])
    expect(getMovementsInRange(movements, '2026-12-05', '2026-12-04')).toEqual([])
  })
})

describe('sortMovementsNewestFirst', () => {
  it('ordena por fecha de negocio y desempata por auditoría', () => {
    const movements = [
      {
        ...movement('old', 1, 0),
        movementDate: '2026-12-01',
        createdAt: '2026-12-01T10:00:00.000Z',
      },
      {
        ...movement('new', 1, 0),
        movementDate: '2026-12-05',
        createdAt: '2026-12-05T10:00:00.000Z',
      },
      {
        ...movement('late', 1, 0),
        movementDate: '2026-12-05',
        createdAt: '2026-12-05T18:00:00.000Z',
      },
    ]
    expect(sortMovementsNewestFirst(movements).map((m) => m.id)).toEqual(['late', 'new', 'old'])
  })
})

describe('getDailyFlow', () => {
  const now = BASE_DATE

  it('etiqueta los últimos 7 días con el día de la semana', () => {
    const flow = getDailyFlow([], 7, now)
    expect(flow).toHaveLength(7)
    expect(flow.at(-1)?.label).toBe('Hoy')
    expect(new Set(flow.map((item) => item.label)).size).toBe(7)
    expect(new Set(flow.map((item) => item.key)).size).toBe(7)
  })

  it('usa fechas y claves únicas en periodos largos para no repetir la semana', () => {
    for (const days of [30, 90]) {
      const flow = getDailyFlow([], days, now)
      expect(flow).toHaveLength(days)
      expect(new Set(flow.map((item) => item.label)).size).toBe(days)
      expect(new Set(flow.map((item) => item.key)).size).toBe(days)
      expect(flow.at(-1)?.label).toBe('Hoy')
    }
  })

  it('acumula entradas y salidas en el día correcto', () => {
    const movements = [
      movement('1', 5, 0, 'ingreso'),
      movement('2', 3, 0, 'salida'),
      movement('3', 4, 1, 'ingreso'),
    ]
    const flow = getDailyFlow(movements, 7, now)
    expect(flow.at(-1)?.entradas).toBe(5)
    expect(flow.at(-1)?.salidas).toBe(3)
    expect(flow.at(-2)?.entradas).toBe(4)
  })
})

describe('buildKardex', () => {
  it('calcula el saldo hacia atrás desde la existencia actual', () => {
    const movements = [
      movement('3', 5, 0, 'ingreso'),
      movement('2', 3, 1, 'salida'),
      movement('1', 8, 2, 'ingreso'),
    ]
    const rows = buildKardex(product(), movements, 10)
    expect(rows.map((row) => row.balance)).toEqual([8, 5, 10])
    expect(rows.map((row) => row.signedQty)).toEqual([8, -3, 5])
  })

  it('ignora movimientos de otros productos y ordena por fecha', () => {
    const other = { ...movement('x', 10, 0, 'ingreso'), productId: 'p-otro' }
    const rows = buildKardex(
      product(),
      [other, movement('2', 5, 0, 'ingreso'), movement('1', 2, 2, 'ingreso')],
      7,
    )
    expect(rows).toHaveLength(2)
    expect(rows.at(-1)?.movement.id).toBe('2')
    expect(rows.at(-1)?.balance).toBe(7)
  })
})
