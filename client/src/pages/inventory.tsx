import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  Download,
  PackageSearch,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react'
import { KpiCard } from '@/components/ui/kpi-card'
import { SearchInput } from '@/components/ui/search-input'
import { FilterChips } from '@/components/ui/filter-chips'
import { DataTable, type Column } from '@/components/ui/data-table'
import { Pagination } from '@/components/ui/pagination'
import { StatusBadge } from '@/components/domain/status-badge'
import { EmptyState } from '@/components/ui/empty-state'
import { Button } from '@/components/ui/button'
import { buttonClass } from '@/components/ui/button-styles'
import { STATUS_META, getCategoryMap, getCategoryLabel } from '@/domain/catalog'
import {
  getAlerts,
  getStatusCounts,
  getStatusForProduct,
  getStockMap,
  isCriticalStock,
} from '@/domain/selectors'
import type { Product, StockStatus } from '@/domain/types'
import { formatNumber } from '@/lib/format'
import { formatQuantity } from '@/domain/units'
import { useInventoryStore } from '@/store/useInventoryStore'
import { useToastStore } from '@/store/useToastStore'
import { usePagination } from '@/lib/usePagination'
import { downloadCsv } from '@/lib/csv'
import { ProductDrawer } from '@/features/inventory/product-drawer'

const PAGE_SIZE = 10

function matchesSearch(product: Product, term: string) {
  if (!term) return true
  return (
    product.sku.toLowerCase().includes(term) ||
    product.name.toLowerCase().includes(term) ||
    (product.barcode ?? '').includes(term)
  )
}

interface InventoryRow {
  product: Product
  total: number
  status: StockStatus
  categoryName: string
}

export function InventoryPage() {
  const data = useInventoryStore((state) => state.data)
  const refresh = useInventoryStore((state) => state.refresh)
  const isRefreshing = useInventoryStore((state) => state.isRefreshing)
  const pushToast = useToastStore((state) => state.push)
  const [searchParams] = useSearchParams()
  const [search, setSearch] = useState(searchParams.get('q') ?? '')
  const [category, setCategory] = useState('all')
  const [status, setStatus] = useState(searchParams.get('estado') ?? 'all')
  const [selected, setSelected] = useState<Product | null>(null)

  // Sincroniza los filtros cuando la búsqueda del topbar cambia la URL.
  /* oxlint-disable react/set-state-in-effect */
  useEffect(() => {
    const q = searchParams.get('q')
    if (q !== null) setSearch(q)
    const estado = searchParams.get('estado')
    if (estado) setStatus(estado)
  }, [searchParams])
  /* oxlint-enable react/set-state-in-effect */

  const stockMap = useMemo(() => getStockMap(data.stock), [data.stock])
  const categoryMap = useMemo(() => getCategoryMap(data.categories), [data.categories])
  const statusCounts = useMemo(
    () => getStatusCounts(data.products, data.stock),
    [data.products, data.stock],
  )
  const alerts = useMemo(() => getAlerts(data.products, data.stock), [data.products, data.stock])
  const criticalCount = useMemo(
    () =>
      alerts.filter((product) => isCriticalStock(stockMap.get(product.id) ?? 0, product.minStock))
        .length,
    [alerts, stockMap],
  )

  const rows = useMemo<InventoryRow[]>(() => {
    const term = search.trim().toLowerCase()
    return data.products
      .filter((product) => {
        if (!product.active) return false
        if (category !== 'all' && product.categoryId !== category) return false
        const productStatus = getStatusForProduct(product, stockMap)
        if (status === 'alertas') {
          if (productStatus === 'normal') return false
        } else if (status !== 'all' && productStatus !== status) {
          return false
        }
        return matchesSearch(product, term)
      })
      .map((product) => ({
        product,
        total: stockMap.get(product.id) ?? 0,
        status: getStatusForProduct(product, stockMap),
        categoryName: categoryMap.get(product.categoryId) ?? product.categoryId,
      }))
  }, [category, categoryMap, data.products, search, status, stockMap])

  // Conteos de cada filtro calculados con el resto de filtros ya aplicados.
  const categoryCounts = useMemo(() => {
    const term = search.trim().toLowerCase()
    const counts: Record<string, number> = { all: 0 }
    for (const product of data.products) {
      if (!product.active) continue
      const productStatus = getStatusForProduct(product, stockMap)
      const matchesStatus =
        status === 'all' ||
        (status === 'alertas' ? productStatus !== 'normal' : productStatus === status)
      if (!matchesStatus || !matchesSearch(product, term)) continue
      counts.all += 1
      counts[product.categoryId] = (counts[product.categoryId] ?? 0) + 1
    }
    return counts
  }, [data.products, search, status, stockMap])

  const filteredStatusCounts = useMemo(() => {
    const term = search.trim().toLowerCase()
    const counts = { all: 0, alertas: 0, sin_stock: 0, bajo: 0, normal: 0 }
    for (const product of data.products) {
      if (!product.active) continue
      if (category !== 'all' && product.categoryId !== category) continue
      if (!matchesSearch(product, term)) continue
      const productStatus = getStatusForProduct(product, stockMap)
      counts.all += 1
      counts[productStatus] += 1
      if (productStatus !== 'normal') counts.alertas += 1
    }
    return counts
  }, [category, data.products, search, stockMap])

  const pagination = usePagination(rows, PAGE_SIZE, `${search}|${category}|${status}`)
  const activeProducts = data.products.filter((product) => product.active).length
  const normalCount = statusCounts.normal

  const handleRefresh = async () => {
    await refresh()
    pushToast('Inventario actualizado.')
  }

  const exportCsv = () => {
    if (rows.length === 0) {
      pushToast('No hay artículos para exportar con los filtros actuales.', 'info')
      return
    }
    const csvRows: Array<Array<string | number>> = [
      ['SKU', 'Producto', 'Unidad', 'Categoría', 'Stock mínimo', 'Existencias', 'Estado'],
      ...rows.map((row) => [
        row.product.sku,
        row.product.name,
        row.product.unit,
        row.categoryName,
        row.product.minStock,
        row.total,
        STATUS_META[row.status].label,
      ]),
    ]
    downloadCsv('inventario.csv', csvRows)
    pushToast(`Se exportaron ${rows.length} artículos.`)
  }

  const columns: Column<InventoryRow>[] = [
    {
      key: 'sku',
      header: 'SKU',
      sortable: true,
      sortValue: (row) => row.product.sku,
      render: (row) => (
        <span className="font-mono text-xs tabular-nums text-on-surface-variant">
          {row.product.sku}
        </span>
      ),
    },
    {
      key: 'product',
      header: 'Producto',
      sortable: true,
      sortValue: (row) => row.product.name,
      render: (row) => (
        <div className="flex min-w-52 flex-col gap-0.5">
          <span className="font-medium text-on-surface">{row.product.name}</span>
          <span className="text-xs text-on-surface-variant">{row.categoryName}</span>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Categoría',
      sortable: true,
      sortValue: (row) => row.categoryName,
      render: (row) => <span className="text-sm text-on-surface-variant">{row.categoryName}</span>,
    },
    {
      key: 'stock',
      header: 'Existencias',
      align: 'right',
      sortable: true,
      sortValue: (row) => row.total,
      render: (row) => (
        <span
          className={
            row.status === 'sin_stock'
              ? 'font-mono text-sm tabular-nums text-error'
              : row.status === 'bajo'
                ? 'font-mono text-sm tabular-nums text-secondary'
                : 'font-mono text-sm tabular-nums text-on-surface'
          }
        >
          {formatQuantity(row.total, row.product.unit)}
        </span>
      ),
    },
    {
      key: 'min',
      header: 'Mínimo',
      align: 'right',
      sortable: true,
      sortValue: (row) => row.product.minStock,
      render: (row) => (
        <span className="font-mono text-xs tabular-nums text-on-surface-variant">
          {formatQuantity(row.product.minStock, row.product.unit)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Estado',
      sortable: true,
      sortValue: (row) => row.status,
      render: (row) => (
        <StatusBadge
          status={row.status}
          critical={isCriticalStock(row.total, row.product.minStock)}
        />
      ),
    },
    {
      key: 'action',
      header: 'Acción',
      align: 'right',
      render: (row) => (
        <div onClick={(event) => event.stopPropagation()}>
          <Link
            to={`/movimientos/nuevo?producto=${encodeURIComponent(row.product.sku)}&tipo=${
              row.status === 'normal' ? 'ajuste_positivo' : 'ingreso'
            }`}
            className="inline-flex items-center rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap text-primary transition-colors hover:bg-surface-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label={`Actualizar stock de ${row.product.name}`}
          >
            Actualizar stock
          </Link>
        </div>
      ),
    },
  ]

  const clearFilters = () => {
    setSearch('')
    setCategory('all')
    setStatus('all')
  }

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Resumen de inventario" className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <KpiCard
          label="Total de SKUs activos"
          value={formatNumber(activeProducts)}
          hint={`Distribuidos en ${data.categories.length} categorías`}
          icon={Boxes}
        />
        <KpiCard
          label="Con stock normal"
          value={formatNumber(normalCount)}
          hint={`${((normalCount / Math.max(1, activeProducts)) * 100).toFixed(1)}% disponible en el almacén`}
          hintClassName="text-success"
          icon={CheckCircle2}
          iconClassName="text-success"
        />
        <KpiCard
          label="Requieren reposición"
          value={`${alerts.length} artículos`}
          hint={`${criticalCount} en nivel crítico · ${statusCounts.bajo} en stock bajo`}
          icon={AlertTriangle}
          iconClassName="text-secondary"
          valueClassName="text-secondary"
        />
      </section>

      <section className="overflow-hidden rounded-xl bg-surface-lowest">
        <div className="flex flex-col gap-4 border-b border-outline-variant/60 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-outline" aria-hidden />
              <h2 className="text-sm font-semibold text-on-surface">Existencias</h2>
              <span className="text-xs text-on-surface-variant">
                {formatNumber(rows.length)} resultados
              </span>
            </div>
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <SearchInput
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar SKU, producto o código..."
                aria-label="Buscar en inventario"
                wrapperClassName="min-w-48 flex-1 sm:w-72 sm:flex-none"
              />
              <Button
                variant="secondary"
                onClick={() => void handleRefresh()}
                disabled={isRefreshing}
              >
                <RefreshCw
                  className={isRefreshing ? 'h-4 w-4 animate-spin' : 'h-4 w-4'}
                  aria-hidden
                />
                {isRefreshing ? 'Actualizando…' : 'Actualizar stock'}
              </Button>
              <Button variant="secondary" onClick={exportCsv} disabled={rows.length === 0}>
                <Download className="h-4 w-4" aria-hidden />
                Exportar CSV
              </Button>
            </div>
          </div>

          <FilterChips
            label="Filtrar por categoría"
            value={category}
            onChange={setCategory}
            options={[
              { value: 'all', label: 'Todas', count: categoryCounts.all },
              ...data.categories.map((item) => ({
                value: item.id,
                label: getCategoryLabel(data.categories, item.id),
                count: categoryCounts[item.id] ?? 0,
              })),
            ]}
          />

          <FilterChips
            label="Filtrar por estado de stock"
            value={status}
            onChange={setStatus}
            options={[
              { value: 'all', label: 'Todos', count: filteredStatusCounts.all },
              { value: 'alertas', label: 'Solo alertas', count: filteredStatusCounts.alertas },
              {
                value: 'sin_stock',
                label: 'Sin stock',
                count: filteredStatusCounts.sin_stock,
              },
              { value: 'bajo', label: 'Stock bajo', count: filteredStatusCounts.bajo },
              { value: 'normal', label: 'Normal', count: filteredStatusCounts.normal },
            ]}
          />

          {(search || category !== 'all' || status !== 'all') && (
            <div>
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                Limpiar filtros
              </Button>
            </div>
          )}
        </div>

        <DataTable
          columns={columns}
          rows={pagination.pageItems}
          rowKey={(row) => row.product.id}
          caption="Existencias de inventario"
          defaultSort={{ key: 'stock', direction: 'asc' }}
          onRowClick={(row) => setSelected(row.product)}
          empty={
            <EmptyState
              icon={PackageSearch}
              title="No hay productos con esos filtros"
              description="Prueba con otra búsqueda, categoría o estado de stock."
              action={
                <Button variant="secondary" size="sm" onClick={clearFilters}>
                  Limpiar filtros
                </Button>
              }
            />
          }
          mobileRender={(row) => (
            <button
              type="button"
              className="flex w-full flex-col gap-2 text-left"
              onClick={() => setSelected(row.product)}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-on-surface-variant">{row.product.sku}</span>
                <StatusBadge
                  status={row.status}
                  critical={isCriticalStock(row.total, row.product.minStock)}
                />
              </div>
              <span className="text-sm font-medium text-on-surface">{row.product.name}</span>
              <div className="flex items-center justify-between text-xs text-on-surface-variant">
                <span>{row.categoryName}</span>
                <span className="font-mono tabular-nums">
                  {formatQuantity(row.total, row.product.unit)} / mín.{' '}
                  {formatQuantity(row.product.minStock, row.product.unit)}
                </span>
              </div>
              <Link
                to={`/movimientos/nuevo?producto=${encodeURIComponent(row.product.sku)}&tipo=${
                  row.status === 'normal' ? 'ajuste_positivo' : 'ingreso'
                }`}
                onClick={(event) => event.stopPropagation()}
                className={buttonClass('secondary', 'sm', 'mt-1 self-start')}
              >
                Actualizar stock
              </Link>
            </button>
          )}
        />

        <Pagination
          page={pagination.page}
          pageSize={pagination.pageSize}
          total={pagination.total}
          onPageChange={pagination.setPage}
          itemLabel="artículos"
        />
      </section>

      <ProductDrawer product={selected} onClose={() => setSelected(null)} />
    </div>
  )
}
