import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownToLine, ArrowUpFromLine, ClipboardList, Download, Filter } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { KpiCard } from '@/components/ui/kpi-card'
import { SearchInput } from '@/components/ui/search-input'
import { FilterChips } from '@/components/ui/filter-chips'
import { DataTable, type Column } from '@/components/ui/data-table'
import { Pagination } from '@/components/ui/pagination'
import { MovementBadge } from '@/components/domain/movement-badge'
import { EmptyState } from '@/components/ui/empty-state'
import { Button } from '@/components/ui/button'
import { buttonClass } from '@/components/ui/button-styles'
import { MOVEMENT_META, MOVEMENT_REASONS } from '@/domain/catalog'
import { getTodayStats } from '@/domain/selectors'
import { localDateKey, parseMovementDate, signedQuantity } from '@/domain/movements'
import { formatNumber, formatRelativeDay } from '@/lib/format'
import { formatSignedQuantity } from '@/domain/units'
import { downloadCsv } from '@/lib/csv'
import { useInventoryStore } from '@/store/useInventoryStore'
import { usePagination } from '@/lib/usePagination'
import { useToastStore } from '@/store/useToastStore'
import type { Movement, MovementType } from '@/domain/types'

const PAGE_SIZE = 12

const TYPE_FILTERS = [
  { value: 'all', label: 'Todos' },
  { value: 'ingreso', label: 'Ingresos' },
  { value: 'salida', label: 'Salidas' },
  { value: 'ajuste_positivo', label: 'Ajustes +' },
  { value: 'ajuste_negativo', label: 'Ajustes −' },
]

export function MovementsPage() {
  const data = useInventoryStore((state) => state.data)
  const pushToast = useToastStore((state) => state.push)
  const [search, setSearch] = useState('')
  const [type, setType] = useState('all')
  const [range, setRange] = useState('7')
  const [now] = useState(() => new Date())

  const productMap = useMemo(
    () => new Map(data.products.map((product) => [product.id, product])),
    [data.products],
  )
  const userMap = useMemo(() => new Map(data.users.map((user) => [user.id, user])), [data.users])
  const warehouseMap = useMemo(
    () => new Map(data.warehouses.map((warehouse) => [warehouse.id, warehouse])),
    [data.warehouses],
  )
  const movementStats = useMemo(() => getTodayStats(data.movements), [data.movements])

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase()
    const start = new Date(now)
    start.setHours(0, 0, 0, 0)
    start.setDate(start.getDate() - (Number(range) - 1))
    const startKey = localDateKey(start)
    const endKey = localDateKey(now)
    return data.movements
      .filter((movement) => movement.movementDate >= startKey && movement.movementDate <= endKey)
      .filter((movement) => (type === 'all' ? true : movement.type === type))
      .filter((movement) => {
        if (!term) return true
        const product = productMap.get(movement.productId)
        return (
          product?.sku.toLowerCase().includes(term) ||
          product?.name.toLowerCase().includes(term) ||
          movement.folio.toLowerCase().includes(term) ||
          (movement.reason ?? '').toLowerCase().includes(term) ||
          movement.reference?.toLowerCase().includes(term)
        )
      })
      .sort((a, b) => {
        const dateDiff = b.movementDate.localeCompare(a.movementDate)
        if (dateDiff !== 0) return dateDiff
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      })
  }, [data.movements, now, productMap, range, search, type])

  const pagination = usePagination(rows, PAGE_SIZE, `${search}|${type}|${range}`)

  const exportCsv = () => {
    const csvRows: Array<Array<string | number>> = [
      [
        'Folio',
        'Fecha',
        'Tipo',
        'SKU',
        'Producto',
        'Cantidad',
        'Unidad',
        'Motivo',
        'Referencia',
        'Responsable',
      ],
      ...rows.map((movement) => {
        const product = productMap.get(movement.productId)
        return [
          movement.folio,
          movement.movementDate,
          MOVEMENT_META[movement.type].label,
          product?.sku ?? '',
          product?.name ?? '',
          signedQuantity(movement),
          product?.unit ?? '',
          movement.reason ?? '',
          movement.reference ?? '',
          userMap.get(movement.userId)?.name ?? '',
        ]
      }),
    ]
    downloadCsv('movimientos.csv', csvRows)
    pushToast(`Se exportaron ${rows.length} movimientos.`)
  }

  const columns: Column<Movement>[] = [
    {
      key: 'date',
      header: 'Fecha',
      sortable: true,
      sortValue: (movement) => movement.movementDate,
      render: (movement) => (
        <span className="whitespace-nowrap text-xs text-on-surface-variant">
          {formatRelativeDay(parseMovementDate(movement.movementDate), now)}
        </span>
      ),
    },
    {
      key: 'folio',
      header: 'Folio',
      render: (movement) => (
        <span className="whitespace-nowrap font-mono text-xs tabular-nums text-on-surface-variant">
          {movement.folio}
        </span>
      ),
    },
    {
      key: 'product',
      header: 'Producto',
      sortable: true,
      sortValue: (movement) => productMap.get(movement.productId)?.name ?? '',
      render: (movement) => {
        const product = productMap.get(movement.productId)
        return (
          <div className="flex min-w-48 flex-col gap-0.5">
            <span className="font-medium text-on-surface">
              {product?.name ?? 'Producto eliminado'}
            </span>
            <span className="font-mono text-xs text-on-surface-variant">{product?.sku ?? '—'}</span>
          </div>
        )
      },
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
                ? 'font-mono text-sm tabular-nums text-success'
                : 'font-mono text-sm tabular-nums text-error'
            }
          >
            {formatSignedQuantity(signedQuantity(movement), product?.unit ?? 'pieza')}
          </span>
        )
      },
    },
    {
      key: 'reason',
      header: 'Motivo',
      render: (movement) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm text-on-surface">{movement.reason ?? 'Sin motivo'}</span>
          {movement.reference ? (
            <span className="text-xs text-on-surface-variant">{movement.reference}</span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'warehouse',
      header: 'Almacén',
      render: (movement) => (
        <span className="text-sm text-on-surface-variant">
          {warehouseMap.get(movement.warehouseId)?.name ?? '—'}
        </span>
      ),
    },
    {
      key: 'user',
      header: 'Responsable',
      render: (movement) => (
        <span className="text-sm text-on-surface-variant">
          {userMap.get(movement.userId)?.name ?? '—'}
        </span>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Resumen del día" className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <KpiCard
          label="Entradas de hoy"
          value={formatNumber(movementStats.entradas.units)}
          hint={`${movementStats.entradas.count} movimientos registrados`}
          icon={ArrowDownToLine}
          iconClassName="text-success"
        />
        <KpiCard
          label="Salidas de hoy"
          value={formatNumber(movementStats.salidas.units)}
          hint={`${movementStats.salidas.count} movimientos registrados`}
          icon={ArrowUpFromLine}
          iconClassName="text-secondary"
        />
        <KpiCard
          label="Ajustes de hoy"
          value={formatNumber(movementStats.ajustes.count)}
          hint={`${movementStats.ajustes.delta >= 0 ? '+' : ''}${formatNumber(
            movementStats.ajustes.delta,
          )} unidades netas por conteo`}
          icon={ClipboardList}
        />
      </section>

      <section className="overflow-hidden rounded-xl bg-surface-lowest">
        <div className="flex flex-col gap-4 border-b border-outline-variant/60 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-outline" aria-hidden />
              <h2 className="text-sm font-semibold text-on-surface">Historial de movimientos</h2>
              <span className="text-xs text-on-surface-variant">
                {formatNumber(rows.length)} registros
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar producto, folio o referencia..."
                aria-label="Buscar movimientos"
                wrapperClassName="w-full sm:w-72"
              />
              <Button variant="secondary" size="md" onClick={exportCsv}>
                <Download className="h-4 w-4" aria-hidden />
                Exportar
              </Button>
              <Link to="/movimientos/nuevo" className={buttonClass('primary', 'md')}>
                Registrar movimiento
              </Link>
            </div>
          </div>

          <FilterChips
            label="Filtrar por tipo de movimiento"
            value={type}
            onChange={setType}
            options={TYPE_FILTERS.map((option) => ({
              ...option,
              count:
                option.value === 'all'
                  ? data.movements.length
                  : data.movements.filter(
                      (movement) => movement.type === (option.value as MovementType),
                    ).length,
            }))}
          />

          <FilterChips
            label="Filtrar por periodo"
            value={range}
            onChange={setRange}
            options={[
              { value: '1', label: 'Hoy' },
              { value: '7', label: 'Últimos 7 días' },
              { value: '30', label: 'Últimos 30 días' },
            ]}
          />
        </div>

        <DataTable
          columns={columns}
          rows={pagination.pageItems}
          rowKey={(movement) => movement.id}
          caption="Historial de movimientos"
          defaultSort={{ key: 'date', direction: 'desc' }}
          empty={
            <EmptyState
              icon={ClipboardList}
              title="No hay movimientos en este periodo"
              description="Ajusta los filtros o registra una entrada, salida o ajuste."
              action={
                <Link to="/movimientos/nuevo" className={buttonClass('primary', 'sm')}>
                  Registrar movimiento
                </Link>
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
                <span className="text-sm font-medium text-on-surface">{product?.name}</span>
                <div className="flex items-center justify-between text-xs text-on-surface-variant">
                  <span>
                    {formatRelativeDay(parseMovementDate(movement.movementDate), now)} ·{' '}
                    {movement.reason ?? 'Sin motivo'}
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatSignedQuantity(signedQuantity(movement), product?.unit ?? 'pieza')}
                  </span>
                </div>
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

      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-on-surface">Motivos disponibles</h2>
          <p className="mt-1 text-xs text-on-surface-variant">
            {MOVEMENT_REASONS.ingreso.length} de ingreso · {MOVEMENT_REASONS.salida.length} de
            salida ·{' '}
            {MOVEMENT_REASONS.ajuste_positivo.length + MOVEMENT_REASONS.ajuste_negativo.length} de
            ajuste
          </p>
        </div>
        {import.meta.env.DEV ? (
          <Link to="/styleguide" className={buttonClass('tertiary', 'sm')}>
            Ver sistema de diseño
          </Link>
        ) : null}
      </Card>
    </div>
  )
}
