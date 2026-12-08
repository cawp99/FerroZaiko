import type { SupabaseClient } from '@supabase/supabase-js'
import { localDateKey } from '@/domain/movements'
import type { MovementType } from '@/domain/types'
import {
  toBusinessDate,
  toInventoryStatus,
  type InventoryStatusItem,
  type InventoryStatusRow,
} from './supabaseMappers'
import type { RepoResult } from './repository'
import { escapeLike, translateDbError, translateRpcError } from './supabaseErrors'

// ---------------------------------------------------------------------------
// T-20 · Búsqueda rápida por código (vista v_inventory_status)
// ---------------------------------------------------------------------------

/**
 * Busca por SKU: primero coincidencia exacta; si no hay, coincidencia parcial
 * (ILIKE). Devuelve ficha, grupo, stock actual y estado ya calculado.
 */
export async function searchProductsBySku(
  client: SupabaseClient,
  term: string,
  limit = 10,
): Promise<RepoResult<InventoryStatusItem[]>> {
  const query = term.trim()
  if (!query) return { ok: true, data: [] }

  const exact = await client
    .from('v_inventory_status')
    .select('*')
    .eq('sku', query.toUpperCase())
    .limit(1)
  if (exact.error) return { ok: false, error: translateDbError(exact.error) }
  if (exact.data && exact.data.length > 0) {
    return { ok: true, data: (exact.data as unknown as InventoryStatusRow[]).map(toInventoryStatus) }
  }

  const partial = await client
    .from('v_inventory_status')
    .select('*')
    .ilike('sku', `%${escapeLike(query)}%`)
    .order('sku')
    .limit(limit)
  if (partial.error) return { ok: false, error: translateDbError(partial.error) }
  return {
    ok: true,
    data: ((partial.data ?? []) as unknown as InventoryStatusRow[]).map(toInventoryStatus),
  }
}

// ---------------------------------------------------------------------------
// T-23 / T-25 · KPIs del dashboard en una sola llamada
// ---------------------------------------------------------------------------

export interface DashboardKpis {
  totalProducts: number
  totalMovements: number
  movementsToday: number
  outOfStock: number
  lowStock: number
}

/** `today` es la fecha local del navegador (YYYY-MM-DD) para contar "movimientos del día". */
export async function getDashboardKpis(
  client: SupabaseClient,
  today: string = localDateKey(),
): Promise<RepoResult<DashboardKpis>> {
  const { data, error } = await client.rpc('get_dashboard_kpis', { p_today: today })
  if (error) return { ok: false, error: translateRpcError(error) }

  const kpis = data as Record<string, number | string> | null
  if (!kpis) return { ok: false, error: { code: 'UNKNOWN', message: 'Sin datos de KPIs.' } }
  return {
    ok: true,
    data: {
      totalProducts: Number(kpis.total_products),
      totalMovements: Number(kpis.total_movements),
      movementsToday: Number(kpis.movements_today),
      outOfStock: Number(kpis.out_of_stock),
      lowStock: Number(kpis.low_stock),
    },
  }
}

// ---------------------------------------------------------------------------
// T-27 / T-29 · Historial de movimientos paginado
// ---------------------------------------------------------------------------

export interface MovementReportFilters {
  /** Fecha de negocio inicial, YYYY-MM-DD (inclusive). */
  from?: string
  /** Fecha de negocio final, YYYY-MM-DD (inclusive). Por defecto: hoy (con 1 día de tolerancia). */
  to?: string
  type?: MovementType
  productId?: string
  /** Texto libre sobre SKU o nombre. */
  search?: string
  /** Página base 1. */
  page?: number
  pageSize?: number
}

export interface MovementReportRow {
  id: string
  folio: string
  productId: string
  sku: string
  productName: string
  type: MovementType
  quantity: number
  unitCost?: number
  referenceType?: string
  stockAfter?: number
  observations?: string
  movementDate: string
  createdAt: string
  userId: string
}

export interface MovementReportPage {
  rows: MovementReportRow[]
  total: number
  page: number
  pageSize: number
}

interface ReportRpcRow {
  id: number
  folio: string | null
  product_id: number
  sku: string | null
  product_name: string | null
  movement_type: MovementType
  quantity: number | string
  unit_cost: number | string | null
  reference_type: string | null
  stock_after: number | string | null
  observations: string | null
  movement_date: string
  business_date: string
  created_at: string | null
  created_by: string | null
  total_count: number | string
}

export async function getMovementsReport(
  client: SupabaseClient,
  filters: MovementReportFilters = {},
): Promise<RepoResult<MovementReportPage>> {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 20, 1), 200)
  const page = Math.max(filters.page ?? 1, 1)

  const productId = filters.productId ? Number(filters.productId) : null
  if (productId !== null && !Number.isInteger(productId)) {
    return { ok: false, error: { code: 'VALIDATION', message: 'Producto inválido.' } }
  }

  const { data, error } = await client.rpc('get_movements_report', {
    p_from: filters.from ?? null,
    p_to: filters.to ?? null,
    p_type: filters.type ?? null,
    p_product_id: productId,
    p_search: filters.search?.trim() || null,
    p_limit: pageSize,
    p_offset: (page - 1) * pageSize,
  })
  if (error) return { ok: false, error: translateRpcError(error) }

  const raw = (data ?? []) as ReportRpcRow[]
  return {
    ok: true,
    data: {
      page,
      pageSize,
      total: raw.length > 0 ? Number(raw[0].total_count) : 0,
      rows: raw.map((row) => ({
        id: String(row.id),
        folio: row.folio ?? `MOV-${row.id}`,
        productId: String(row.product_id),
        sku: row.sku ?? '',
        productName: row.product_name ?? '',
        type: row.movement_type,
        quantity: Number(row.quantity),
        unitCost: row.unit_cost === null ? undefined : Number(row.unit_cost),
        referenceType: row.reference_type ?? undefined,
        stockAfter: row.stock_after === null ? undefined : Number(row.stock_after),
        observations: row.observations ?? undefined,
        movementDate: toBusinessDate(row.business_date ?? row.movement_date),
        createdAt: row.created_at ?? row.movement_date,
        userId: row.created_by ?? '',
      })),
    },
  }
}
