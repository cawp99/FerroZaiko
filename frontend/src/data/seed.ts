import { localDateKey } from '@/domain/movements'
import type {
  AppData,
  Category,
  SeedCategoryId,
  Warehouse,
  Movement,
  MovementType,
  Product,
  StockRecord,
  Supplier,
  Unit,
  User,
} from '@/domain/types'

type Rng = () => number

interface NamedProduct {
  product: Product
  stock: number
}

type DraftMovementType = 'entrada' | 'salida' | 'ajuste'

interface DraftMovement {
  productId: string
  type: DraftMovementType
  qty: number
  reason: string
  reference?: string
  observations?: string
  userId: string
  createdAt: Date
}

const SEED_VERSION = 3

const CATEGORY_COUNT: Record<SeedCategoryId, number> = {
  tornilleria: 486,
  plomeria: 318,
  pinturas: 302,
  herramientas: 100,
  construccion: 42,
}

const CATEGORY_TARGET_VALUE: Record<SeedCategoryId, number> = {
  tornilleria: 80_000,
  plomeria: 95_000,
  pinturas: 110_000,
  herramientas: 130_000,
  construccion: 67_950,
}

const CATEGORY_PREFIX: Record<SeedCategoryId, string> = {
  tornilleria: 'TOR',
  plomeria: 'PLM',
  pinturas: 'PNT',
  herramientas: 'FER',
  construccion: 'CON',
}

const CATEGORY_COST_GUESS: Record<SeedCategoryId, number> = {
  tornilleria: 25,
  plomeria: 70,
  pinturas: 110,
  herramientas: 700,
  construccion: 250,
}

const CATEGORY_STOCK_RANGE: Record<SeedCategoryId, [number, number]> = {
  tornilleria: [1, 45],
  plomeria: [1, 30],
  pinturas: [1, 20],
  herramientas: [1, 10],
  construccion: [1, 30],
}

const CATEGORY_MIN_RANGE: Record<SeedCategoryId, [number, number]> = {
  tornilleria: [4, 20],
  plomeria: [4, 15],
  pinturas: [3, 10],
  herramientas: [2, 6],
  construccion: [5, 20],
}

const CATEGORY_RESERVE_STOCK: Record<SeedCategoryId, number> = {
  tornilleria: 12,
  plomeria: 8,
  pinturas: 5,
  herramientas: 3,
  construccion: 6,
}

const BRANDS: Record<SeedCategoryId, string[]> = {
  tornilleria: ['Spax', 'Fijaciones MX', 'Truper', 'Aceros del Bajío', 'Genérico'],
  plomeria: ['Amanco', 'Urrea', 'Rotoplas', 'Plomería Industrial', 'Genérico'],
  pinturas: ['Comex', 'Sherwin-Williams', 'Berel', 'Comex Centro', 'Genérico'],
  herramientas: ['Bosch', 'Truper', 'Makita', 'DeWalt', 'Urrea', 'Stanley'],
  construccion: ['Cruz Azul', 'Cemex', 'Materiales del Valle', 'Aceros del Bajío', 'Genérico'],
}

const SUPPLIERS_BY_CATEGORY: Record<SeedCategoryId, string[]> = {
  tornilleria: ['sup-fijaciones', 'sup-truper', 'sup-bajio'],
  plomeria: ['sup-plomeria', 'sup-rotoplas', 'sup-truper'],
  pinturas: ['sup-comex', 'sup-norte'],
  herramientas: ['sup-truper', 'sup-norte', 'sup-bajio'],
  construccion: ['sup-valle', 'sup-bajio', 'sup-norte'],
}

const NAMES: Record<SeedCategoryId, string[]> = {
  tornilleria: [
    'Tornillo Drywall',
    'Pija para madera',
    'Perno hexagonal',
    'Tuerca galvanizada',
    'Rondana plana',
    'Clavo para concreto',
    'Remache pop',
    'Ancla de expansión',
  ],
  plomeria: [
    'Tubo PVC Hidráulico',
    'Codo PVC 90°',
    'Te PVC sanitaria',
    'Llave de paso',
    'Válvula de check',
    'Conexión flexible',
    'Manguera reforzada',
    'Niple galvanizado',
  ],
  pinturas: [
    'Pintura Vinílica',
    'Esmalte Sintético',
    'Sellador Acrílico',
    'Thinner Estándar',
    'Brocha de Cerda',
    'Rodillo Profesional',
    'Esmalte Epóxico',
  ],
  herramientas: [
    'Taladro Percutor',
    'Rotomartillo',
    'Esmeriladora Angular',
    'Llave Stilson',
    'Juego de Desarmadores',
    'Martillo de Uña',
    'Pinza de Presión',
    'Flexómetro',
    'Sierra Circular',
    'Cúter Profesional',
  ],
  construccion: [
    'Cemento Gris',
    'Cal Hidratada',
    'Yeso de Construcción',
    'Arena Fina',
    'Grava Triturada',
    'Block de Concreto',
    'Varilla Corrugada',
    'Alambre Recocido',
    'Malla Electrosoldada',
  ],
}

const SPECS: Record<SeedCategoryId, string[]> = {
  tornilleria: [
    '#6 x 1"',
    '#8 x 1 1/4"',
    '#10 x 2"',
    '1/4" x 2"',
    '5/16" x 3"',
    '3/8" x 4"',
    '1/2" x 6"',
  ],
  plomeria: ['1/2"', '3/4"', '1"', '1 1/4"', '2"', 'x 3m', 'x 6m'],
  pinturas: [
    'Blanco Mate',
    'Blanco Satinado',
    'Gris Perla',
    'Rojo Óxido',
    'Azul Marino',
    'Negro Mate',
    'Transparente',
    '1L',
    '4L',
    '19L',
  ],
  herramientas: [
    '1/2" 650W',
    '1/2" 800W',
    '4 1/2" 900W',
    '14" Uso Rudo',
    '6 pzas',
    '16 oz',
    '10"',
    '5m',
    '7 1/4" 1400W',
    '18mm',
  ],
  construccion: [
    '50 kg',
    '25 kg',
    '40 kg',
    'm³',
    '15x20x40 cm',
    '3/8" x 12m',
    '1/2" x 12m',
    'Calibre 18',
    '6x6 10/10',
  ],
}

function mulberry32(seed: number): Rng {
  let state = seed
  return () => {
    state |= 0
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pick<T>(rng: Rng, values: readonly T[]): T {
  return values[Math.floor(rng() * values.length)] as T
}

function int(rng: Rng, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function round4(value: number): number {
  return Math.round((value + Number.EPSILON) * 10_000) / 10_000
}

function distribute(rng: Rng, count: number, total: number, min: number, max: number): number[] {
  const values = Array.from({ length: count }, () => min)
  let remaining = total - min * count
  let guard = 0
  while (remaining > 0 && guard < 100_000) {
    const index = int(rng, 0, count - 1)
    if (values[index]! < max) {
      values[index]! += 1
      remaining -= 1
    }
    guard += 1
  }
  return values
}

const USERS: User[] = [
  { id: 'u-carlos', name: 'Carlos Mendoza', role: 'almacen', initials: 'CM' },
  { id: 'u-laura', name: 'Laura Díaz', role: 'mostrador', initials: 'LD' },
  { id: 'u-ana', name: 'Ana Ruiz', role: 'dueno', initials: 'AR' },
]

const CATEGORIES: Array<Category & { id: SeedCategoryId }> = [
  { id: 'tornilleria', name: 'Tornillería' },
  { id: 'plomeria', name: 'Plomería' },
  { id: 'pinturas', name: 'Pinturas' },
  { id: 'herramientas', name: 'Herramientas' },
  { id: 'construccion', name: 'Construcción' },
]

const SUPPLIERS: Supplier[] = [
  { id: 'sup-truper', name: 'Distribuidora Truper', leadTimeDays: 3 },
  { id: 'sup-plomeria', name: 'Plomería Industrial', leadTimeDays: 4 },
  { id: 'sup-comex', name: 'Comex Centro', leadTimeDays: 2 },
  { id: 'sup-valle', name: 'Materiales del Valle', leadTimeDays: 5 },
  { id: 'sup-norte', name: 'Distribuidora Norte', leadTimeDays: 6 },
  { id: 'sup-fijaciones', name: 'Fijaciones MX', leadTimeDays: 3 },
  { id: 'sup-bajio', name: 'Aceros del Bajío', leadTimeDays: 7 },
  { id: 'sup-rotoplas', name: 'Rotoplas', leadTimeDays: 5 },
]

const WAREHOUSES: Warehouse[] = [{ id: 'wh-principal', name: 'Almacén principal', isDefault: true }]

const DEFAULT_WAREHOUSE_ID = WAREHOUSES[0]!.id

function namedProduct(input: {
  sku: string
  name: string
  brand: string
  categoryId: SeedCategoryId
  supplierId: string
  unit: Unit
  cost: number
  price: number
  minStock: number
  reorderPoint: number
  reorderQty: number
  stock: number
}): NamedProduct {
  return {
    product: {
      id: `p-${input.sku}`,
      sku: input.sku,
      name: input.name,
      brand: input.brand,
      categoryId: input.categoryId,
      supplierId: input.supplierId,
      unit: input.unit,
      cost: input.cost,
      price: input.price,
      minStock: input.minStock,
      reorderPoint: input.reorderPoint,
      reorderQty: input.reorderQty,
      barcode: `750${String(1000000000 + input.sku.length * 97).slice(0, 10)}`,
      active: true,
    },
    stock: input.stock,
  }
}

const NAMED: NamedProduct[] = [
  namedProduct({
    sku: 'CON-0115',
    name: 'Cemento Gris 50 kg',
    brand: 'Cruz Azul',
    categoryId: 'construccion',
    supplierId: 'sup-valle',
    unit: 'bulto',
    cost: 195,
    price: 245,
    minStock: 20,
    reorderPoint: 30,
    reorderQty: 100,
    stock: 0,
  }),
  namedProduct({
    sku: 'FER-1042',
    name: 'Taladro Percutor 1/2" 650W',
    brand: 'Bosch',
    categoryId: 'herramientas',
    supplierId: 'sup-norte',
    unit: 'pieza',
    cost: 1420,
    price: 1890,
    minStock: 6,
    reorderPoint: 8,
    reorderQty: 20,
    stock: 2,
  }),
  namedProduct({
    sku: 'PLM-0318',
    name: 'Llave de paso bronce 3/4"',
    brand: 'Urrea',
    categoryId: 'plomeria',
    supplierId: 'sup-plomeria',
    unit: 'pieza',
    cost: 148,
    price: 215,
    minStock: 12,
    reorderPoint: 16,
    reorderQty: 36,
    stock: 7,
  }),
  namedProduct({
    sku: 'TOR-0891',
    name: 'Tornillo Drywall #6 x 1" (Caja 1000)',
    brand: 'Spax',
    categoryId: 'tornilleria',
    supplierId: 'sup-fijaciones',
    unit: 'caja',
    cost: 165,
    price: 230,
    minStock: 10,
    reorderPoint: 15,
    reorderQty: 30,
    stock: 4,
  }),
  namedProduct({
    sku: 'PLM-0204',
    name: 'Tubo PVC Hidráulico 3/4" x 6m',
    brand: 'Amanco',
    categoryId: 'plomeria',
    supplierId: 'sup-plomeria',
    unit: 'tramo',
    cost: 88,
    price: 125,
    minStock: 20,
    reorderPoint: 30,
    reorderQty: 80,
    stock: 54,
  }),
  namedProduct({
    sku: 'FER-0520',
    name: 'Llave Stilson 14" Uso Rudo',
    brand: 'Truper',
    categoryId: 'herramientas',
    supplierId: 'sup-truper',
    unit: 'pieza',
    cost: 310,
    price: 429,
    minStock: 8,
    reorderPoint: 10,
    reorderQty: 24,
    stock: 18,
  }),
  namedProduct({
    sku: 'PNT-0412',
    name: 'Pintura Vinílica Blanco Mate 19L',
    brand: 'Comex',
    categoryId: 'pinturas',
    supplierId: 'sup-comex',
    unit: 'cubeta',
    cost: 1180,
    price: 1590,
    minStock: 10,
    reorderPoint: 14,
    reorderQty: 30,
    stock: 22,
  }),
  namedProduct({
    sku: 'ELE-2031',
    name: 'Extensión Eléctrica 10m Calibre 12',
    brand: 'Truper',
    categoryId: 'herramientas',
    supplierId: 'sup-truper',
    unit: 'pieza',
    cost: 320,
    price: 449,
    minStock: 6,
    reorderPoint: 8,
    reorderQty: 18,
    stock: 4,
  }),
  namedProduct({
    sku: 'PLM-0772',
    name: 'Codo PVC 90° 1/2"',
    brand: 'Amanco',
    categoryId: 'plomeria',
    supplierId: 'sup-plomeria',
    unit: 'pieza',
    cost: 18,
    price: 32,
    minStock: 5,
    reorderPoint: 8,
    reorderQty: 18,
    stock: 3,
  }),
  namedProduct({
    sku: 'PNT-0588',
    name: 'Thinner Estándar 4L',
    brand: 'Comex',
    categoryId: 'pinturas',
    supplierId: 'sup-comex',
    unit: 'cubeta',
    cost: 95,
    price: 145,
    minStock: 10,
    reorderPoint: 14,
    reorderQty: 24,
    stock: 6,
  }),
]

function buildName(categoryId: SeedCategoryId, rng: Rng): string {
  const base = pick(rng, NAMES[categoryId])
  const spec = pick(rng, SPECS[categoryId])
  if (categoryId === 'plomeria' && spec.startsWith('x ') && base.startsWith('Tubo')) {
    return `${base} 3/4" ${spec}`
  }
  if (categoryId === 'tornilleria') {
    return `${base} ${spec} (${pick(rng, ['Caja 100', 'Caja 500', 'Caja 1000', 'Bolsa 50'])})`
  }
  if (categoryId === 'pinturas') {
    return `${base} ${spec}`
  }
  return `${base} ${spec}`
}

function unitFor(categoryId: SeedCategoryId, name: string): Unit {
  if (categoryId === 'herramientas') return 'pieza'
  if (categoryId === 'tornilleria') return 'caja'
  if (categoryId === 'pinturas') {
    return name.startsWith('Brocha') || name.startsWith('Rodillo') ? 'pieza' : 'cubeta'
  }
  if (categoryId === 'plomeria') {
    if (name.startsWith('Tubo')) return 'tramo'
    if (name.startsWith('Manguera')) return 'metro'
    return 'pieza'
  }
  if (
    name.startsWith('Cemento') ||
    name.startsWith('Cal') ||
    name.startsWith('Yeso') ||
    name.startsWith('Arena') ||
    name.startsWith('Grava')
  ) {
    return 'bulto'
  }
  if (name.startsWith('Varilla')) return 'tramo'
  return 'pieza'
}

function createGeneratedProduct(
  categoryId: SeedCategoryId,
  rng: Rng,
  index: number,
  cost: number,
  stock: number,
  minStock: number,
  usedBarcodes: Set<string>,
): { product: Product; stock: number } {
  const prefix = CATEGORY_PREFIX[categoryId]
  const sku = `${prefix}-${3000 + index}`
  let barcode = ''
  let attempt = 0
  do {
    barcode = `750${String(100_000_000 + index * 997 + attempt).padStart(10, '0')}`
    attempt += 1
  } while (usedBarcodes.has(barcode))
  usedBarcodes.add(barcode)

  const margin = 1.3 + rng() * 0.35
  const name = buildName(categoryId, rng)
  const product: Product = {
    id: `p-${sku}`,
    sku,
    name,
    brand: pick(rng, BRANDS[categoryId]),
    categoryId,
    supplierId: pick(rng, SUPPLIERS_BY_CATEGORY[categoryId]),
    unit: unitFor(categoryId, name),
    cost: round4(cost),
    price: round2(cost * margin),
    minStock,
    reorderPoint: Math.ceil(minStock * 1.5),
    reorderQty: Math.ceil(minStock * 3),
    barcode,
    active: true,
  }

  return {
    product,
    stock,
  }
}

function splitStock(product: Product, total: number): StockRecord[] {
  return [{ productId: product.id, warehouseId: DEFAULT_WAREHOUSE_ID, qty: Math.max(0, total) }]
}

function buildCategoryProducts(
  categoryId: SeedCategoryId,
  rng: Rng,
  usedBarcodes: Set<string>,
): { products: Product[]; stock: StockRecord[] } {
  const named = NAMED.filter((item) => item.product.categoryId === categoryId)
  const namedValue = named.reduce((total, item) => total + item.stock * (item.product.cost ?? 0), 0)
  const target = CATEGORY_TARGET_VALUE[categoryId]
  const remainingTarget = target - namedValue
  const generatedCount = CATEGORY_COUNT[categoryId] - named.length
  const reserveStock = CATEGORY_RESERVE_STOCK[categoryId]
  const reserveApprox = (remainingTarget / generatedCount) * 0.75

  const products: Product[] = named.map((item) => item.product)
  const stock: StockRecord[] = named.map((item) => ({
    productId: item.product.id,
    warehouseId: DEFAULT_WAREHOUSE_ID,
    qty: item.stock,
  }))

  const weightedCount = generatedCount - 1
  const weights = Array.from({ length: weightedCount }, () => 0.5 + rng())
  const weightSum = weights.reduce((total, weight) => total + weight, 0)
  let generatedValue = 0

  for (let index = 0; index < weightedCount; index += 1) {
    const targetValue = ((remainingTarget - reserveApprox) * weights[index]!) / weightSum
    const [minMin, minMax] = CATEGORY_MIN_RANGE[categoryId]
    const [maxStock] = [CATEGORY_STOCK_RANGE[categoryId][1]]
    const minStock = int(rng, minMin, minMax)
    const stockQty = clamp(
      Math.round(targetValue / CATEGORY_COST_GUESS[categoryId]),
      minStock + 1,
      maxStock,
    )
    const cost = stockQty > 0 ? targetValue / stockQty : targetValue
    const built = createGeneratedProduct(
      categoryId,
      rng,
      index,
      cost,
      stockQty,
      minStock,
      usedBarcodes,
    )
    products.push(built.product)
    stock.push(...splitStock(built.product, stockQty))
    generatedValue += stockQty * (built.product.cost ?? 0)
  }

  const reserveCost = (remainingTarget - generatedValue) / reserveStock
  const reserve = createGeneratedProduct(
    categoryId,
    rng,
    weightedCount,
    reserveCost > 0.01 ? reserveCost : reserveApprox / reserveStock,
    reserveStock,
    Math.max(1, reserveStock - 2),
    usedBarcodes,
  )
  reserve.product.name = `${reserve.product.name} · Línea ${CATEGORY_PREFIX[categoryId]}`
  reserve.product.minStock = Math.max(1, reserveStock - 2)
  reserve.product.reorderPoint = Math.ceil(reserve.product.minStock * 1.5)
  reserve.product.reorderQty = Math.ceil(reserve.product.minStock * 3)
  products.push(reserve.product)
  stock.push(...splitStock(reserve.product, reserveStock))

  return { products, stock }
}

function atDay(dayOffset: number, hour: number, minute: number): Date {
  const now = new Date()
  const date = new Date(now)
  date.setHours(hour, minute, 0, 0)
  date.setDate(date.getDate() - dayOffset)

  // Los movimientos de hoy nunca deben quedar en el futuro: se comprimen
  // proporcionalmente entre las 8:00 y diez minutos antes de la hora actual.
  if (dayOffset === 0) {
    const latest = new Date(now.getTime() - 10 * 60 * 1000)
    const dayStart = new Date(now)
    dayStart.setHours(8, 0, 0, 0)
    const start =
      dayStart.getTime() < latest.getTime() ? dayStart : new Date(latest.getTime() - 60 * 60 * 1000)
    const available = latest.getTime() - start.getTime()
    if (date.getTime() > latest.getTime()) {
      if (available <= 0) return latest
      const requested = hour + minute / 60
      const ratio = Math.min(1, Math.max(0, (requested - 8) / 10))
      return new Date(start.getTime() + ratio * available)
    }
  }

  return date
}

function buildMovements(products: Product[], stock: StockRecord[], rng: Rng): Movement[] {
  const stockMap = new Map<string, number>()
  for (const record of stock) {
    stockMap.set(record.productId, (stockMap.get(record.productId) ?? 0) + record.qty)
  }
  const namedIds = new Set(NAMED.map((item) => item.product.id))
  const namedBySku = new Map(NAMED.map((item) => [item.product.sku, item.product]))
  const generic = products.filter((product) => !namedIds.has(product.id))
  const drafts: DraftMovement[] = []

  const add = (draft: DraftMovement) => drafts.push(draft)

  const namedMovement = (
    sku: string,
    type: DraftMovementType,
    qty: number,
    dayOffset: number,
    hour: number,
    minute: number,
    reason: string,
    reference: string,
    userId: string,
    observations?: string,
  ) => {
    const product = namedBySku.get(sku)
    if (!product) return
    add({
      productId: product.id,
      type,
      qty,
      reason,
      reference,
      observations,
      userId,
      createdAt: atDay(dayOffset, hour, minute),
    })
  }

  // Historial reconocible para el top de rotación.
  namedMovement(
    'TOR-0891',
    'entrada',
    50,
    6,
    9,
    40,
    'Compra a proveedor',
    'Factura Prov. #4120',
    'u-carlos',
    'El proveedor confirmó la entrega completa en el andén principal. Se revisaron las cajas una por una y se detectaron dos con empaque golpeado, pero el producto interno llegó en buen estado. Se anexa evidencia fotográfica al expediente de la factura para cualquier aclaración futura con el área de compras.',
  )
  namedMovement(
    'PLM-0204',
    'entrada',
    60,
    6,
    10,
    20,
    'Compra a proveedor',
    'Factura Prov. #4128',
    'u-carlos',
  )
  namedMovement(
    'CON-0115',
    'entrada',
    86,
    5,
    9,
    10,
    'Compra a proveedor',
    'Factura Prov. #4141',
    'u-carlos',
  )
  namedMovement(
    'PNT-0412',
    'entrada',
    30,
    5,
    11,
    0,
    'Compra a proveedor',
    'Remisión Comex #702',
    'u-carlos',
  )
  namedMovement(
    'FER-0520',
    'salida',
    -12,
    4,
    13,
    15,
    'Venta mostrador',
    'Ticket mostrador #1061',
    'u-laura',
  )
  namedMovement(
    'PNT-0588',
    'salida',
    -2,
    4,
    9,
    25,
    'Venta mostrador',
    'Ticket mostrador #1054',
    'u-laura',
  )
  namedMovement(
    'PLM-0318',
    'salida',
    -4,
    3,
    10,
    50,
    'Venta mostrador',
    'Ticket mostrador #1072',
    'u-laura',
  )
  namedMovement(
    'TOR-0891',
    'salida',
    -48,
    3,
    17,
    5,
    'Venta mostrador',
    'Ticket mayoreo #2214',
    'u-ana',
  )
  namedMovement(
    'PLM-0204',
    'salida',
    -64,
    2,
    15,
    40,
    'Venta mostrador',
    'Ticket mayoreo #2221',
    'u-ana',
  )
  namedMovement(
    'PNT-0412',
    'salida',
    -14,
    2,
    12,
    30,
    'Venta mostrador',
    'Ticket mostrador #1081',
    'u-laura',
  )
  namedMovement(
    'CON-0115',
    'salida',
    -86,
    1,
    16,
    20,
    'Venta mostrador',
    'Ticket mayoreo #2230',
    'u-ana',
  )

  // Hoy: los movimientos visibles en el mockup.
  namedMovement(
    'PLM-0204',
    'entrada',
    30,
    0,
    13,
    15,
    'Compra a proveedor',
    'Factura Prov. #4412',
    'u-carlos',
  )
  namedMovement(
    'FER-1042',
    'salida',
    -2,
    0,
    12,
    48,
    'Venta mostrador',
    'Ticket mostrador #1098',
    'u-laura',
  )
  namedMovement(
    'PNT-0412',
    'salida',
    -4,
    0,
    11,
    30,
    'Venta mostrador',
    'Ticket mostrador #1094',
    'u-laura',
  )
  namedMovement(
    'FER-0520',
    'entrada',
    12,
    0,
    10,
    5,
    'Compra a proveedor',
    'Remisión Truper #881',
    'u-carlos',
  )
  namedMovement(
    'TOR-0891',
    'ajuste',
    -1,
    0,
    9,
    40,
    'Conteo físico',
    'Conteo físico matutino',
    'u-carlos',
  )
  namedMovement(
    'CON-0115',
    'salida',
    -10,
    0,
    8,
    52,
    'Venta mostrador',
    'Ticket mostrador #1089',
    'u-laura',
  )

  const entradaUsed = new Map<string, number>()
  const pickForEntrada = (qty: number): Product => {
    let candidate = pick(rng, generic)
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const available = stockMap.get(candidate.id) ?? 0
      const used = entradaUsed.get(candidate.id) ?? 0
      if (used + qty <= available) return candidate
      candidate = pick(rng, generic)
    }
    return candidate
  }

  const addGenericEntrada = (qty: number, dayOffset: number, hour: number, minute: number) => {
    const product = pickForEntrada(qty)
    const used = entradaUsed.get(product.id) ?? 0
    entradaUsed.set(product.id, used + qty)
    add({
      productId: product.id,
      type: 'entrada',
      qty,
      reason: pick(rng, ['Compra a proveedor', 'Reposición de bodega', 'Devolución de cliente']),
      reference: `Factura Prov. #${int(rng, 4200, 4700)}`,
      userId: 'u-carlos',
      createdAt: atDay(dayOffset, hour, minute),
    })
  }

  const addGenericSalida = (qty: number, dayOffset: number, hour: number, minute: number) => {
    const product = pick(rng, generic)
    add({
      productId: product.id,
      type: 'salida',
      qty: -qty,
      reason: pick(rng, ['Venta mostrador', 'Consumo interno', 'Salida por garantía']),
      reference: `Ticket mostrador #${int(rng, 1000, 1300)}`,
      userId: rng() > 0.2 ? 'u-laura' : 'u-ana',
      createdAt: atDay(dayOffset, hour, minute),
    })
  }

  // Días anteriores.
  for (let dayOffset = 6; dayOffset >= 1; dayOffset -= 1) {
    const entradas = int(rng, 6, 12)
    for (let index = 0; index < entradas; index += 1) {
      addGenericEntrada(int(rng, 1, 12), dayOffset, int(rng, 8, 17), int(rng, 0, 59))
    }
    const salidas = int(rng, 12, 22)
    for (let index = 0; index < salidas; index += 1) {
      addGenericSalida(int(rng, 1, 4), dayOffset, int(rng, 8, 18), int(rng, 0, 59))
    }
    if (rng() > 0.4) {
      const product = pick(rng, generic)
      add({
        productId: product.id,
        type: 'ajuste',
        qty: -int(rng, 1, 2),
        reason: pick(rng, ['Conteo físico', 'Merma', 'Producto dañado']),
        reference: 'Conteo físico',
        userId: 'u-carlos',
        createdAt: atDay(dayOffset, int(rng, 8, 17), int(rng, 0, 59)),
      })
    }
  }

  // Hoy: 16 entradas genéricas (204 unidades) y 61 salidas (176 unidades).
  const entradaQuantities = distribute(rng, 16, 204, 4, 20)
  entradaQuantities.forEach((qty, index) => {
    addGenericEntrada(qty, 0, 8 + Math.floor(index / 4), int(rng, 0, 59))
  })

  const salidaQuantities = distribute(rng, 61, 176, 1, 5)
  salidaQuantities.forEach((qty, index) => {
    addGenericSalida(qty, 0, 9 + Math.floor(index / 7), int(rng, 0, 59))
  })

  const adjustmentProduct = pick(rng, generic)
  add({
    productId: adjustmentProduct.id,
    type: 'ajuste',
    qty: -1,
    reason: 'Conteo físico',
    reference: 'Conteo físico matutino',
    userId: 'u-carlos',
    createdAt: atDay(0, 9, 20),
  })

  drafts.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())

  return drafts.map((draft, index) => {
    const type: MovementType =
      draft.type === 'entrada'
        ? 'ingreso'
        : draft.type === 'salida'
          ? 'salida'
          : draft.qty < 0
            ? 'ajuste_negativo'
            : 'ajuste_positivo'
    return {
      id: `mov-${index + 1}`,
      folio: `MOV-${2000 + index}`,
      productId: draft.productId,
      type,
      quantity: Math.abs(draft.qty),
      warehouseId: DEFAULT_WAREHOUSE_ID,
      reason: draft.reason,
      reference: draft.reference,
      observations: draft.observations,
      userId: draft.userId,
      movementDate: localDateKey(draft.createdAt),
      createdAt: draft.createdAt.toISOString(),
    }
  })
}

export function createSeedData(): AppData {
  const rng = mulberry32(20261203)
  const usedBarcodes = new Set<string>()
  const products: Product[] = []
  const stock: StockRecord[] = []

  for (const category of CATEGORIES) {
    const built = buildCategoryProducts(category.id, rng, usedBarcodes)
    products.push(...built.products)
    stock.push(...built.stock)
  }

  products.sort((a, b) => a.sku.localeCompare(b.sku))

  const movements = buildMovements(products, stock, rng)

  return {
    version: SEED_VERSION,
    categories: CATEGORIES,
    suppliers: SUPPLIERS,
    warehouses: WAREHOUSES,
    products,
    stock,
    movements,
    users: USERS,
  }
}

export const SEED_STORAGE_KEY = 'ferreteria.v1'
export const SEED_VERSION_NUMBER = SEED_VERSION
