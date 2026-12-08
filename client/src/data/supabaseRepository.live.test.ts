/**
 * Prueba "en vivo" del adaptador contra el proyecto REAL de Supabase.
 * Se omite sola si no están las variables; NO corre en `npm test` normal.
 *
 *   VITE_SUPABASE_URL=...  VITE_SUPABASE_ANON_KEY=...  \
 *   VITE_LIVE_EMAIL=operador@ferrozaiko.com  VITE_LIVE_PASSWORD=...  \
 *   npx vitest run src/data/supabaseRepository.live.test.ts
 *
 * Crea datos con prefijo LIVE- (producto, grupo, movimientos). Limpieza al final de
 * `server/supabase/verify_remote.sql` (sección "limpiar pruebas en vivo").
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { localDateKey } from '@/domain/movements'
import { createSupabaseRepository, type SupabaseInventoryRepository } from './supabaseRepository'
import { getDashboardKpis, getMovementsReport, searchProductsBySku } from './supabaseQueries'
import { isSessionExpired } from './supabaseErrors'

const env = import.meta.env
const url = env.VITE_SUPABASE_URL
const anonKey = env.VITE_SUPABASE_ANON_KEY
const email = env.VITE_LIVE_EMAIL
const password = env.VITE_LIVE_PASSWORD
const enabled = Boolean(url && anonKey && email && password)

describe.skipIf(!enabled)('LIVE · adaptador de Supabase contra el proyecto real', () => {
  let client: SupabaseClient
  let repo: SupabaseInventoryRepository
  const sku = `LIVE-${Date.now()}`
  const today = localDateKey()
  let categoryId = ''
  let productId = ''
  let movementsTodayBefore = 0

  beforeAll(async () => {
    vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 })
    client = createClient(url!, anonKey!)
    const { error } = await client.auth.signInWithPassword({ email: email!, password: password! })
    if (error) throw new Error(`No se pudo iniciar sesión: ${error.message}`)
    repo = createSupabaseRepository(() => client)
  })

  it('getSnapshot trae la semilla (almacén por defecto, productos y saldos)', async () => {
    const data = await repo.getSnapshot()
    expect(data.warehouses.some((w) => w.isDefault)).toBe(true)
    expect(data.products.length).toBeGreaterThanOrEqual(8)
    expect(data.categories.length).toBeGreaterThanOrEqual(5)
    expect(data.stock.length).toBeGreaterThanOrEqual(8)
    const fer = data.products.find((p) => p.sku === 'FER-1042')
    expect(fer).toBeDefined()
    expect(data.users.length).toBeGreaterThanOrEqual(1)
  })

  it('createCategory es idempotente y no distingue mayúsculas', async () => {
    const first = await repo.createCategory('LIVE categoría')
    expect(first.ok).toBe(true)
    if (!first.ok) return
    const again = await repo.createCategory('live CATEGORÍA')
    expect(again.ok && again.data.id).toBe(first.data.id)
    categoryId = first.data.id
  })

  it('createProduct crea el producto y el trigger inicializa su saldo en 0', async () => {
    const created = await repo.createProduct({
      sku: sku.toLowerCase(),
      name: 'Producto de prueba LIVE',
      unit: 'pieza',
      categoryId,
      minStock: 5,
    })
    expect(created.ok).toBe(true)
    if (!created.ok) return
    productId = created.data.id
    expect(created.data.sku).toBe(sku) // se normaliza a mayúsculas
    expect(created.data.active).toBe(true)

    const data = await repo.getSnapshot()
    const rows = data.stock.filter((s) => s.productId === productId)
    expect(rows).toHaveLength(1)
    expect(rows[0].qty).toBe(0)
  })

  it('createProduct con SKU repetido → DUPLICATE_SKU', async () => {
    const dup = await repo.createProduct({
      sku,
      name: 'Otro',
      unit: 'pieza',
      categoryId,
      minStock: 1,
    })
    expect(dup.ok).toBe(false)
    if (!dup.ok) expect(dup.error.code).toBe('DUPLICATE_SKU')
  })

  it('registerMovement: ingreso / salida / ajuste y reglas de stock', async () => {
    const before = await getDashboardKpis(client, today)
    expect(before.ok).toBe(true)
    if (before.ok) movementsTodayBefore = before.data.movementsToday

    const base = { productId, movementDate: today }
    const inn = await repo.registerMovement({ ...base, type: 'ingreso', quantity: 10, referenceType: 'LIVE prueba' })
    expect(inn.ok && [inn.data.stock, inn.data.status]).toEqual([10, 'normal'])

    const out = await repo.registerMovement({ ...base, type: 'salida', quantity: 6 })
    expect(out.ok && [out.data.stock, out.data.status]).toEqual([4, 'bajo'])

    const tooMuch = await repo.registerMovement({ ...base, type: 'salida', quantity: 100 })
    expect(tooMuch.ok).toBe(false)
    if (!tooMuch.ok) expect(tooMuch.error.code).toBe('INSUFFICIENT_STOCK')

    const adj = await repo.registerMovement({ ...base, type: 'ajuste_negativo', quantity: 4 })
    expect(adj.ok && [adj.data.stock, adj.data.status]).toEqual([0, 'sin_stock'])

    // El intento fallido no debe haber alterado el saldo
    const data = await repo.getSnapshot()
    expect(data.stock.find((s) => s.productId === productId)?.qty).toBe(0)
  })

  it('registerMovement: fecha demasiado futura → VALIDATION (error del RPC)', async () => {
    const future = new Date()
    future.setDate(future.getDate() + 5)
    const res = await repo.registerMovement({
      productId,
      type: 'ingreso',
      quantity: 1,
      movementDate: localDateKey(future),
    })
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('VALIDATION')
  })

  it('updateProduct cambia datos pero no el estado activo', async () => {
    const res = await repo.updateProduct(productId, {
      sku,
      name: 'Producto LIVE editado',
      unit: 'caja',
      categoryId,
      minStock: 7,
    })
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.data.name).toBe('Producto LIVE editado')
      expect(res.data.unit).toBe('caja')
      expect(res.data.minStock).toBe(7)
      expect(res.data.active).toBe(true)
    }
  })

  it('searchProductsBySku: exacta y parcial, con estado calculado', async () => {
    const exact = await searchProductsBySku(client, sku)
    expect(exact.ok && exact.data).toHaveLength(1)
    if (exact.ok) expect(exact.data[0].status).toBe('sin_stock')

    const partial = await searchProductsBySku(client, 'LIVE-')
    expect(partial.ok && partial.data.length).toBeGreaterThanOrEqual(1)
  })

  it('getMovementsReport: filtra por producto, orden desc, total y paginación', async () => {
    const all = await getMovementsReport(client, { from: today, to: today, productId })
    expect(all.ok).toBe(true)
    if (!all.ok) return
    expect(all.data.total).toBe(3) // ingreso, salida, ajuste_negativo (los fallidos no cuentan)
    expect(all.data.rows.map((r) => r.type)).toEqual(['ajuste_negativo', 'salida', 'ingreso'])
    expect(all.data.rows.every((r) => r.movementDate === today)).toBe(true) // T-29: hoy incluido

    const page1 = await getMovementsReport(client, { productId, pageSize: 2, page: 1 })
    const page2 = await getMovementsReport(client, { productId, pageSize: 2, page: 2 })
    expect(page1.ok && page1.data.rows).toHaveLength(2)
    expect(page2.ok && page2.data.rows).toHaveLength(1)

    const onlyOut = await getMovementsReport(client, { productId, type: 'salida' })
    expect(onlyOut.ok && onlyOut.data.total).toBe(1)
  })

  it('getDashboardKpis refleja de inmediato los movimientos nuevos (T-25)', async () => {
    const after = await getDashboardKpis(client, today)
    expect(after.ok).toBe(true)
    if (after.ok) {
      expect(after.data.movementsToday).toBe(movementsTodayBefore + 3)
      expect(after.data.totalProducts).toBeGreaterThanOrEqual(9)
      expect(after.data.outOfStock).toBeGreaterThanOrEqual(2) // PLM-0318 + el producto LIVE
    }
  })

  it('setProductActive(false) bloquea movimientos → INACTIVE_PRODUCT', async () => {
    const off = await repo.setProductActive(productId, false)
    expect(off.ok).toBe(true)
    const res = await repo.registerMovement({
      productId,
      type: 'ingreso',
      quantity: 1,
      movementDate: today,
    })
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('INACTIVE_PRODUCT')
  })

  it('sin sesión: el RPC se rechaza y se reporta como sesión expirada', async () => {
    const anon = createClient(url!, anonKey!)
    const anonRepo = createSupabaseRepository(() => anon)
    const res = await anonRepo.registerMovement({
      productId,
      type: 'ingreso',
      quantity: 1,
      movementDate: today,
    })
    expect(res.ok).toBe(false)
    if (!res.ok) expect(isSessionExpired(res.error)).toBe(true)
  })
})
