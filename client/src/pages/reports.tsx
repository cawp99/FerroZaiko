import { useMemo, useState } from 'react'
import { CalendarDays, ClipboardList, Download, Eye, Filter } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DataTable, type Column } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { Field, Input } from '@/components/ui/field'
import { FilterChips } from '@/components/ui/filter-chips'
import { Pagination } from '@/components/ui/pagination'
import { SearchInput } from '@/components/ui/search-input'
import { MovementBadge } from '@/components/domain/movement-badge'
import { MOVEMENT_META } from '@/domain/catalog'
import { localDateKey, parseMovementDate, signedQuantity } from '@/domain/movements'
import { getMovementsInRange, sortMovementsNewestFirst } from '@/domain/selectors'
import { formatSignedQuantity } from '@/domain/units'
import { MovementDetailModal } from '@/features/reports/movement-detail-modal'
import { ReportsAnalysis } from '@/features/reports/reports-analysis'
import { downloadCsv } from '@/lib/csv'
import { formatDate, formatNumber } from '@/lib/format'
import { usePagination } from '@/lib/usePagination'
import { isSupabaseDataSource } from '@/lib/supabase'
import { useInventoryStore } from '@/store/useInventoryStore'
import { useToastStore } from '@/store/useToastStore'
import type { Movement } from '@/domain/types'

const HISTORY_PAGE_SIZE = 12

const TYPE_FILTERS = [
  { value: 'all', label: 'Todos' },
  { value: 'ingreso', label: 'Ingresos' },
  { value: 'salida', label: 'Salidas' },
  { value: 'ajuste_positivo', label: 'Ajustes +' },
  { value: 'ajuste_negativo', label: 'Ajustes −' },
]

const QUICK_RANGES = [
  { value: '7', label: 'Últimos 7 días' },
  { value: '30', label: 'Últimos 30 días' },
  { value: '90', label: 'Últimos 90 días' },
]

/** Desplaza una fecha `YYYY-MM-DD` sin pasar por UTC. */
function shiftDateKey(dateKey: string, days: number): string {
  const parts = dateKey.split('-').map(Number)
  const date = new Date(parts[0] ?? 1970, (parts[1] ?? 1) - 1, parts[2] ?? 1, 12, 0, 0, 0)
  date.setDate(date.getDate() + days)
  return localDateKey(date)
}

export function ReportsPage() {
  const data = useInventoryStore((state) => state.data)
  const pushToast = useToastStore((state) => state.push)
  const [todayKey] = useState(() => localDateKey())
  const [fromDate, setFromDate] = useState(() => shiftDateKey(localDateKey(), -29))
  const [search, setSearch] = useState('')
  const [type, setType] = useState('all')
  const [detailId, setDetailId] = useState<string | null>(null)

  const productMap = useMemo(
    () => new Map(data.products.map((product) => [product.id, product])),
    [data.products],
  )
  const userMap = useMemo(() => new Map(data.users.map((user) => [user.id, user])), [data.users])
  const warehouseMap = useMemo(
    () => new Map(data.warehouses.map((warehouse) => [warehouse.id, warehouse])),
    [data.warehouses],
  )

  const rangePreset = useMemo(() => {
    const match = [7, 30, 90].find((days) => fromDate === shiftDateKey(todayKey, -(days - 1)))
    return match ? String(match) : ''
  }, [fromDate, todayKey])

  const dateRows = useMemo(() => {
    const term = search.trim().toLowerCase()
    const inRange = getMovementsInRange(data.movements, fromDate, todayKey)
    const matched = term
      ? inRange.filter((movement) => {
          const product = productMap.get(movement.productId)
          return (
            product?.sku.toLowerCase().includes(term) || product?.name.toLowerCase().includes(term)
          )
        })
      : inRange
    return sortMovementsNewestFirst(matched)
  }, [data.movements, fromDate, productMap, search, todayKey])

  const typeCounts = useMemo(() => {
    const counts: Record<string, number> = { all: dateRows.length }
    for (const movement of dateRows) {
      counts[movement.type] = (counts[movement.type] ?? 0) + 1
    }
    return counts
  }, [dateRows])

  // Conteos de cada rango rápido calculados con el resto de filtros aplicados.
  const quickRangeCounts = useMemo(() => {
    const term = search.trim().toLowerCase()
    const counts: Record<string, number> = {}
    for (const option of QUICK_RANGES) {
      const startKey = shiftDateKey(todayKey, -(Number(option.value) - 1))
      const inRange = getMovementsInRange(data.movements, startKey, todayKey)
      counts[option.value] = inRange.filter((movement) => {
        if (type !== 'all' && movement.type !== type) return false
        const product = productMap.get(movement.productId)
        return (
          !term ||
          product?.sku.toLowerCase().includes(term) ||
          product?.name.toLowerCase().includes(term)
        )
      }).length
    }
    return counts
  }, [data.movements, productMap, search, todayKey, type])

  const historyRows = useMemo(
    () => (type === 'all' ? dateRows : dateRows.filter((movement) => movement.type === type)),
    [dateRows, type],
  )

  const pagination = usePagination(historyRows, HISTORY_PAGE_SIZE, `${fromDate}|${type}|${search}`)

  const detailMovement = detailId
    ? (data.movements.find((movement) => movement.id === detailId) ?? null)
    : null
  const detailProduct = detailMovement ? productMap.get(detailMovement.productId) : undefined

  const resetFilters = () => {
    setFromDate(shiftDateKey(todayKey, -29))
    setType('all')
    setSearch('')
  }

  const exportHistory = () => {
    const csvRows: Array<Array<string | number>> = [
      [
        'Fecha',
        'Folio',
        'Código',
        'Producto',
        'Tipo',
        'Cantidad',
        'Unidad',
        'Observaciones',
        'Referencia',
        'Costo unitario',
        'Responsable',
      ],
      ...historyRows.map((movement) => {
        const product = productMap.get(movement.productId)
        return [
          movement.movementDate,
          movement.folio,
          product?.sku ?? '',
          product?.name ?? '',
          MOVEMENT_META[movement.type].label,
          signedQuantity(movement),
          product?.unit ?? '',
          movement.observations ?? '',
          movement.referenceType ?? '',
          movement.unitCost ?? '',
          userMap.get(movement.userId)?.name ?? '',
        ]
      }),
    ]
    downloadCsv('reporte-movimientos.csv', csvRows)
    pushToast(`Se exportaron ${historyRows.length} movimientos.`)
  }

  const columns: Column<Movement>[] = [
    {
      key: 'date',
      header: 'Fecha',
      sortable: true,
      sortValue: (movement) => `${movement.movementDate}T${movement.createdAt}`,
      render: (movement) => (
        <div className="flex flex-col gap-0.5 whitespace-nowrap">
          <span className="text-sm text-on-surface">
            {formatDate(parseMovementDate(movement.movementDate))}
          </span>
          <span className="font-mono text-xs tabular-nums text-on-surface-variant">
            {movement.folio}
          </span>
        </div>
      ),
    },
    {
      key: 'sku',
      header: 'Código',
      sortable: true,
      sortValue: (movement) => productMap.get(movement.productId)?.sku ?? '',
      render: (movement) => (
        <span className="whitespace-nowrap font-mono text-xs tabular-nums text-on-surface-variant">
          {productMap.get(movement.productId)?.sku ?? '—'}
        </span>
      ),
    },
    {
      key: 'product',
      header: 'Producto',
      sortable: true,
      sortValue: (movement) => productMap.get(movement.productId)?.name ?? '',
      render: (movement) => (
        <span
          className="block max-w-56 truncate font-medium text-on-surface"
          title={productMap.get(movement.productId)?.name}
        >
          {productMap.get(movement.productId)?.name ?? 'Producto eliminado'}
        </span>
      ),
    },
    {
      key: 'type',
      header: 'Tipo',
      sortable: true,
      sortValue: (movement) => movement.type,
      render: (movement) => <MovementBadge type={movement.type} />,
    },
    {
      key: 'qty',
      header: 'Cantidad',
      align: 'right',
      sortable: true,
      sortValue: (movement) => signedQuantity(movement),
      render: (movement) => {
        const product = productMap.get(movement.productId)
        return (
          <span
            className={
              signedQuantity(movement) > 0
                ? 'whitespace-nowrap font-mono text-sm tabular-nums text-success'
                : 'whitespace-nowrap font-mono text-sm tabular-nums text-error'
            }
          >
            {formatSignedQuantity(signedQuantity(movement), product?.unit ?? 'pieza')}
          </span>
        )
      },
    },
    {
      key: 'observations',
      header: 'Observaciones',
      render: (movement) =>
        movement.observations ? (
          <p
            className="line-clamp-2 max-w-64 text-xs text-on-surface-variant"
            title={movement.observations}
          >
            {movement.observations}
          </p>
        ) : (
          <span className="text-xs text-on-surface-variant">Sin observaciones</span>
        ),
    },
    {
      key: 'detail',
      header: 'Detalle',
      align: 'right',
      render: (movement) => (
        <Button
          variant="tertiary"
          size="sm"
          onClick={() => setDetailId(movement.id)}
          aria-label={`Ver detalle del movimiento ${movement.folio}`}
        >
          <Eye className="h-4 w-4" aria-hidden />
          Ver
        </Button>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-on-surface">Reporte operativo</h2>
          <p className="text-sm text-on-surface-variant">
            Historial de movimientos por rango de fechas y análisis del inventario.
          </p>
        </div>
        <Badge tone="primary" dot>
          {isSupabaseDataSource ? 'Supabase' : 'Datos locales'}
        </Badge>
      </div>

      <section
        aria-label="Historial de movimientos"
        className="overflow-hidden rounded-xl bg-surface-lowest"
      >
        <div className="flex flex-col gap-4 border-b border-outline-variant/60 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-outline" aria-hidden />
              <h2 className="text-sm font-semibold text-on-surface">Historial de movimientos</h2>
              <span className="text-xs tabular-nums text-on-surface-variant">
                {formatNumber(historyRows.length)} registros
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Filtrar por SKU o nombre..."
                aria-label="Filtrar por producto"
                wrapperClassName="w-full sm:w-64"
              />
              <Button
                variant="secondary"
                onClick={exportHistory}
                disabled={historyRows.length === 0}
              >
                <Download className="h-4 w-4" aria-hidden />
                Exportar historial
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
            <div className="w-full sm:w-48">
              <Field label="Desde" htmlFor="reportes-desde" hint="Hasta hoy">
                <Input
                  id="reportes-desde"
                  type="date"
                  value={fromDate}
                  max={todayKey}
                  onChange={(event) => setFromDate(event.target.value)}
                />
              </Field>
            </div>
            <FilterChips
              label="Rangos rápidos"
              value={rangePreset}
              onChange={(value) => setFromDate(shiftDateKey(todayKey, -(Number(value) - 1)))}
              options={QUICK_RANGES.map((option) => ({
                ...option,
                count: quickRangeCounts[option.value] ?? 0,
              }))}
            />
            <p className="flex items-center gap-1.5 pb-2 text-xs text-on-surface-variant">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden />
              Movimientos del {formatDate(fromDate)} al {formatDate(todayKey)}
            </p>
          </div>

          {fromDate > todayKey ? (
            <p className="text-xs text-error" role="alert">
              La fecha inicial no puede ser posterior a hoy.
            </p>
          ) : null}

          <FilterChips
            label="Filtrar por tipo de movimiento"
            value={type}
            onChange={setType}
            options={TYPE_FILTERS.map((option) => ({
              ...option,
              count: typeCounts[option.value] ?? 0,
            }))}
          />
        </div>

        <DataTable
          columns={columns}
          rows={pagination.pageItems}
          rowKey={(movement) => movement.id}
          caption="Historial de movimientos por rango de fechas"
          defaultSort={{ key: 'date', direction: 'desc' }}
          empty={
            <EmptyState
              icon={ClipboardList}
              title="No hay movimientos con estos filtros"
              description="Ajusta la fecha inicial, el tipo de movimiento o el producto para ver otros registros."
              action={
                <Button variant="secondary" size="sm" onClick={resetFilters}>
                  Limpiar filtros
                </Button>
              }
            />
          }
          mobileRender={(movement) => {
            const product = productMap.get(movement.productId)
            return (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-on-surface-variant">
                    {movement.folio}
                  </span>
                  <MovementBadge type={movement.type} />
                </div>
                <span className="text-sm font-medium text-on-surface">
                  {product?.name ?? 'Producto eliminado'}
                </span>
                <div className="flex items-center justify-between gap-2 text-xs text-on-surface-variant">
                  <span>
                    {formatDate(parseMovementDate(movement.movementDate))} · {product?.sku ?? '—'}
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatSignedQuantity(signedQuantity(movement), product?.unit ?? 'pieza')}
                  </span>
                </div>
                {movement.observations ? (
                  <p className="line-clamp-2 text-xs text-on-surface-variant">
                    {movement.observations}
                  </p>
                ) : null}
                <Button
                  variant="tertiary"
                  size="sm"
                  className="self-start px-0"
                  onClick={() => setDetailId(movement.id)}
                  aria-label={`Ver detalle del movimiento ${movement.folio}`}
                >
                  <Eye className="h-4 w-4" aria-hidden />
                  Ver detalle
                </Button>
              </div>
            )
          }}
        />

        <Pagination
          page={pagination.page}
          pageSize={pagination.pageSize}
          total={pagination.total}
          onPageChange={pagination.setPage}
          itemLabel="movimientos"
        />
      </section>

      <ReportsAnalysis />

      <MovementDetailModal
        movement={detailMovement}
        product={detailProduct}
        userName={detailMovement ? (userMap.get(detailMovement.userId)?.name ?? '—') : '—'}
        warehouseName={
          detailMovement ? (warehouseMap.get(detailMovement.warehouseId)?.name ?? '—') : '—'
        }
        onClose={() => setDetailId(null)}
      />
    </div>
  )
}
