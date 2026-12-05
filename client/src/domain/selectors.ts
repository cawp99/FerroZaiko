import { STATUS_ORDER } from './catalog'
import { localDateKey, signedQuantity } from './movements'
import type { AppData, KardexRow, Movement, Product, StockRecord, StockStatus } from './types'

export function getStockMap(stock: StockRecord[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const record of stock) {
    map.set(record.productId, (map.get(record.productId) ?? 0) + record.qty)
  }
  return map
}

export function getStockByWarehouse(stock: StockRecord[], productId: string): StockRecord[] {
  return stock.filter((record) => record.productId === productId && record.qty > 0)
}

export function getStockAt(stock: StockRecord[], productId: string, warehouseId: string): number {
  return stock.find((r) => r.productId === productId && r.warehouseId === warehouseId)?.qty ?? 0
}

export function getStockTotal(stock: StockRecord[], productId: string): number {
  return stock
    .filter((record) => record.productId === productId)
    .reduce((total, record) => total + record.qty, 0)
}

export function getStatus(qty: number, minStock: number): StockStatus {
  if (qty <= 0) return 'sin_stock'
  if (qty <= minStock) return 'bajo'
  return 'normal'
}

/** Matiz visual: dentro de "bajo", marca los que están en la mitad o menos del mínimo. */
export function isCriticalStock(qty: number, minStock: number): boolean {
  return qty > 0 && minStock > 0 && qty <= minStock / 2
}

export function getStatusForProduct(product: Product, stockMap: Map<string, number>): StockStatus {
  return getStatus(stockMap.get(product.id) ?? 0, product.minStock)
}

export function isLowStock(product: Product, stockMap: Map<string, number>): boolean {
  return getStatusForProduct(product, stockMap) !== 'normal'
}

export function getAlerts(products: Product[], stock: StockRecord[]): Product[] {
  const stockMap = getStockMap(stock)
  return products
    .filter((product) => product.active && isLowStock(product, stockMap))
    .sort((a, b) => {
      const statusDiff =
        STATUS_ORDER[getStatusForProduct(a, stockMap)] -
        STATUS_ORDER[getStatusForProduct(b, stockMap)]
      if (statusDiff !== 0) return statusDiff
      return (stockMap.get(a.id) ?? 0) - (stockMap.get(b.id) ?? 0)
    })
}

/** Búsqueda por SKU, código de barras o nombre. Prioriza coincidencia exacta y productos activos. */
export function searchProducts(products: Product[], term: string): Product[] {
  const query = term.trim().toLowerCase()
  if (!query) return []

  const score = (product: Product): number => {
    const sku = product.sku.toLowerCase()
    const barcode = (product.barcode ?? '').toLowerCase()
    const name = product.name.toLowerCase()
    if (sku === query || barcode === query) return 0
    if (sku.startsWith(query) || barcode.startsWith(query)) return 1
    if (name.startsWith(query)) return 2
    if (sku.includes(query) || barcode.includes(query)) return 3
    if (name.includes(query)) return 4
    return 5
  }

  return products
    .filter((product) => score(product) < 5)
    .sort((a, b) => {
      const scoreDiff = score(a) - score(b)
      if (scoreDiff !== 0) return scoreDiff
      const activeDiff = Number(b.active) - Number(a.active)
      if (activeDiff !== 0) return activeDiff
      return a.sku.localeCompare(b.sku)
    })
}

export function getStatusCounts(products: Product[], stock: StockRecord[]) {
  const stockMap = getStockMap(stock)
  const counts: Record<StockStatus, number> = { sin_stock: 0, bajo: 0, normal: 0 }
  for (const product of products) {
    if (!product.active) continue
    counts[getStatusForProduct(product, stockMap)] += 1
  }
  return counts
}

export function getValuation(products: Product[], stock: StockRecord[]): number {
  const stockMap = getStockMap(stock)
  return products.reduce(
    (total, product) => total + (stockMap.get(product.id) ?? 0) * (product.cost ?? 0),
    0,
  )
}

export function getRetailValuation(products: Product[], stock: StockRecord[]): number {
  const stockMap = getStockMap(stock)
  return products.reduce(
    (total, product) => total + (stockMap.get(product.id) ?? 0) * (product.price ?? 0),
    0,
  )
}

export function getTotalUnits(stock: StockRecord[]): number {
  return stock.reduce((total, record) => total + record.qty, 0)
}

export function getDefaultWarehouse(data: Pick<AppData, 'warehouses'>): string {
  return (
    data.warehouses.find((warehouse) => warehouse.isDefault)?.id ?? data.warehouses[0]?.id ?? ''
  )
}

export function getCategoryStats(data: AppData) {
  const stockMap = getStockMap(data.stock)
  return data.categories.map((category) => {
    const products = data.products.filter(
      (product) => product.categoryId === category.id && product.active,
    )
    const normal = products.filter(
      (product) => getStatusForProduct(product, stockMap) === 'normal',
    ).length
    const value = products.reduce(
      (total, product) => total + (stockMap.get(product.id) ?? 0) * (product.cost ?? 0),
      0,
    )
    return {
      category,
      skuCount: products.length,
      normal,
      optimal: normal,
      optimalPercent: products.length === 0 ? 0 : normal / products.length,
      value,
    }
  })
}

export function getTodayMovements(movements: Movement[], now = new Date()): Movement[] {
  const today = localDateKey(now)
  return movements.filter((movement) => movement.movementDate === today)
}

export function getTodayStats(movements: Movement[], now = new Date()) {
  const today = getTodayMovements(movements, now)
  const entradas = today.filter((movement) => movement.type === 'ingreso')
  const salidas = today.filter((movement) => movement.type === 'salida')
  const ajustes = today.filter(
    (movement) => movement.type === 'ajuste_positivo' || movement.type === 'ajuste_negativo',
  )
  return {
    entradas: {
      count: entradas.length,
      units: entradas.reduce((total, movement) => total + movement.quantity, 0),
    },
    salidas: {
      count: salidas.length,
      units: salidas.reduce((total, movement) => total + movement.quantity, 0),
    },
    ajustes: {
      count: ajustes.length,
      delta: ajustes.reduce((total, movement) => total + signedQuantity(movement), 0),
    },
  }
}

export function getPeriodStart(days: number, now = new Date()): Date {
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - (days - 1))
  return start
}

export function getPeriodMovements(
  movements: Movement[],
  days: number,
  now = new Date(),
): Movement[] {
  const startKey = localDateKey(getPeriodStart(days, now))
  const endKey = localDateKey(now)
  return movements.filter(
    (movement) => movement.movementDate >= startKey && movement.movementDate <= endKey,
  )
}

/**
 * Movimientos entre dos fechas de negocio inclusivas (`YYYY-MM-DD`).
 * La comparación es lexicográfica para no depender de zonas horarias.
 */
export function getMovementsInRange(
  movements: Movement[],
  fromDate: string,
  toDate: string,
): Movement[] {
  if (!fromDate || !toDate || fromDate > toDate) return []
  return movements.filter(
    (movement) => movement.movementDate >= fromDate && movement.movementDate <= toDate,
  )
}

/** Ordena del movimiento más reciente al más antiguo, con desempate por auditoría. */
export function sortMovementsNewestFirst(movements: Movement[]): Movement[] {
  return [...movements].sort((a, b) => {
    const dateDiff = b.movementDate.localeCompare(a.movementDate)
    if (dateDiff !== 0) return dateDiff
    return b.createdAt.localeCompare(a.createdAt)
  })
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function dateKey(date: Date): string {
  return localDateKey(date)
}

export function getDailyFlow(movements: Movement[], days: number, now = new Date()) {
  const weekdayFormat = new Intl.DateTimeFormat('es-MX', { weekday: 'short' })
  const shortDateFormat = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short' })
  const fullDateFormat = new Intl.DateTimeFormat('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
  const useWeekdayLabels = days <= 7

  const buckets: {
    key: string
    date: Date
    label: string
    fullLabel: string
    entradas: number
    salidas: number
  }[] = []
  for (let index = days - 1; index >= 0; index -= 1) {
    const date = new Date(now)
    date.setHours(0, 0, 0, 0)
    date.setDate(date.getDate() - index)
    buckets.push({
      key: dateKey(date),
      date,
      label:
        index === 0
          ? 'Hoy'
          : capitalize(
              (useWeekdayLabels ? weekdayFormat : shortDateFormat).format(date).replace('.', ''),
            ),
      fullLabel: capitalize(fullDateFormat.format(date)),
      entradas: 0,
      salidas: 0,
    })
  }

  for (const movement of movements) {
    const bucket = buckets.find((item) => item.key === movement.movementDate)
    if (!bucket) continue
    if (movement.type === 'ingreso') bucket.entradas += movement.quantity
    if (movement.type === 'salida') bucket.salidas += movement.quantity
  }

  return buckets
}

export function getTopRotation(
  products: Product[],
  movements: Movement[],
  days: number,
  limit = 5,
  now = new Date(),
) {
  const period = getPeriodMovements(movements, days, now)
  const map = new Map<string, number>()
  for (const movement of period) {
    if (movement.type !== 'salida') continue
    map.set(movement.productId, (map.get(movement.productId) ?? 0) + movement.quantity)
  }
  const productMap = new Map(products.map((product) => [product.id, product]))
  return [...map.entries()]
    .map(([productId, qty]) => {
      const product = productMap.get(productId)
      if (!product) return null
      return { product, qty, revenue: qty * (product.price ?? 0) }
    })
    .filter((item): item is { product: Product; qty: number; revenue: number } => item !== null)
    .sort((a, b) => b.qty - a.qty)
    .slice(0, limit)
}

export function getLowRotation(
  products: Product[],
  movements: Movement[],
  days: number,
  limit = 5,
  now = new Date(),
) {
  const period = getPeriodMovements(movements, days, now)
  const sold = new Set(
    period.filter((movement) => movement.type === 'salida').map((movement) => movement.productId),
  )
  return products.filter((product) => product.active && !sold.has(product.id)).slice(0, limit)
}

export function getRotationIndex(
  stock: StockRecord[],
  movements: Movement[],
  days: number,
  now = new Date(),
): number {
  const units = getTotalUnits(stock.filter((record) => record.qty > 0))
  if (units === 0) return 0
  const sold = getPeriodMovements(movements, days, now)
    .filter((movement) => movement.type === 'salida')
    .reduce((total, movement) => total + movement.quantity, 0)
  return (sold / units) * (365 / days)
}

export function getShrinkage(
  products: Product[],
  movements: Movement[],
  days: number,
  now = new Date(),
): number {
  const productMap = new Map(products.map((product) => [product.id, product]))
  return getPeriodMovements(movements, days, now)
    .filter((movement) => movement.type === 'ajuste_negativo')
    .reduce((total, movement) => {
      const product = productMap.get(movement.productId)
      return total + movement.quantity * (product?.cost ?? 0)
    }, 0)
}

export function buildKardex(
  product: Product,
  movements: Movement[],
  currentStock: number,
): KardexRow[] {
  const rows = movements
    .filter((movement) => movement.productId === product.id)
    .sort((a, b) => {
      const dateDiff = a.movementDate.localeCompare(b.movementDate)
      if (dateDiff !== 0) return dateDiff
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    })
  const net = rows.reduce((total, movement) => total + signedQuantity(movement), 0)
  let balance = currentStock - net
  return rows.map((movement) => {
    const delta = signedQuantity(movement)
    balance += delta
    return { movement, signedQty: delta, balance }
  })
}

export function getDaysOfCoverage(stock: StockRecord[], movements: Movement[], days: number) {
  const units = getTotalUnits(stock)
  const sold = getPeriodMovements(movements, days)
    .filter((movement) => movement.type === 'salida')
    .reduce((total, movement) => total + movement.quantity, 0)
  const daily = sold / days
  return daily === 0 ? null : units / daily
}
