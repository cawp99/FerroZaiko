import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PackagePlus, Pencil, Power, Tags, Eye, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SearchInput } from '@/components/ui/search-input'
import { FilterChips } from '@/components/ui/filter-chips'
import { DataTable, type Column } from '@/components/ui/data-table'
import { Pagination } from '@/components/ui/pagination'
import { StatusBadge } from '@/components/domain/status-badge'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { getCategoryLabel } from '@/domain/catalog'
import { getStockMap, getStatusForProduct } from '@/domain/selectors'
import { formatCurrency, formatNumber } from '@/lib/format'
import { formatQuantity } from '@/domain/units'
import { useInventoryStore } from '@/store/useInventoryStore'
import { usePagination } from '@/lib/usePagination'
import { useToastStore } from '@/store/useToastStore'
import { ProductForm } from '@/features/products/product-form'
import type { Product, StockStatus } from '@/domain/types'

const PAGE_SIZE = 12

function matchesSearch(product: Product, term: string) {
  if (!term) return true
  return (
    product.sku.toLowerCase().includes(term) ||
    product.name.toLowerCase().includes(term) ||
    (product.barcode ?? '').includes(term)
  )
}

function matchesState(product: Product, state: string) {
  if (state === 'all') return true
  return state === 'active' ? product.active : !product.active
}

interface ProductRow {
  product: Product
  stock: number
  status: StockStatus
}

export function ProductsPage() {
  const data = useInventoryStore((state) => state.data)
  const toggleProductActive = useInventoryStore((state) => state.toggleProductActive)
  const deleteProduct = useInventoryStore((state) => state.deleteProduct)
  const pushToast = useToastStore((state) => state.push)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [state, setState] = useState('active')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)

  const stockMap = useMemo(() => getStockMap(data.stock), [data.stock])

  const rows = useMemo<ProductRow[]>(() => {
    const term = search.trim().toLowerCase()
    return data.products
      .filter((product) => matchesState(product, state))
      .filter((product) => category === 'all' || product.categoryId === category)
      .filter((product) => matchesSearch(product, term))
      .map((product) => ({
        product,
        stock: stockMap.get(product.id) ?? 0,
        status: getStatusForProduct(product, stockMap),
      }))
      .sort((a, b) => a.product.sku.localeCompare(b.product.sku))
  }, [category, data.products, search, state, stockMap])

  // Conteos de cada filtro calculados con el resto de filtros ya aplicados.
  const categoryCounts = useMemo(() => {
    const term = search.trim().toLowerCase()
    const counts: Record<string, number> = { all: 0 }
    for (const product of data.products) {
      if (!matchesState(product, state) || !matchesSearch(product, term)) continue
      counts.all += 1
      counts[product.categoryId] = (counts[product.categoryId] ?? 0) + 1
    }
    return counts
  }, [data.products, search, state])

  const stateCounts = useMemo(() => {
    const term = search.trim().toLowerCase()
    const counts = { all: 0, active: 0, inactive: 0 }
    for (const product of data.products) {
      if (category !== 'all' && product.categoryId !== category) continue
      if (!matchesSearch(product, term)) continue
      counts.all += 1
      counts[product.active ? 'active' : 'inactive'] += 1
    }
    return counts
  }, [category, data.products, search])

  const pagination = usePagination(rows, PAGE_SIZE, `${search}|${category}|${state}`)

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (product: Product) => {
    setEditing(product)
    setFormOpen(true)
  }

  const handleDelete = async (product: Product) => {
    const confirmed = window.confirm(
      `¿Eliminar el producto "${product.name}"? Dejará de aparecer en el catálogo activo y su historial de movimientos se conservará.`,
    )
    if (!confirmed) return

    const result = await deleteProduct(product.id)
    if (!result.ok) {
      pushToast(result.error.message, 'error')
      return
    }
    pushToast('Producto eliminado del catálogo.')
  }

  const columns: Column<ProductRow>[] = [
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
      key: 'name',
      header: 'Producto',
      sortable: true,
      sortValue: (row) => row.product.name,
      render: (row) => (
        <div className="flex min-w-52 flex-col gap-0.5">
          <Link
            to={`/productos/${row.product.sku}`}
            className="font-medium text-on-surface hover:text-primary"
          >
            {row.product.name}
          </Link>
          <span className="text-xs text-on-surface-variant">
            {row.product.barcode ?? 'Sin código de barras'}
          </span>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Categoría',
      sortable: true,
      sortValue: (row) => getCategoryLabel(data.categories, row.product.categoryId),
      render: (row) => (
        <Badge tone="neutral">{getCategoryLabel(data.categories, row.product.categoryId)}</Badge>
      ),
    },
    {
      key: 'unit',
      header: 'Unidad',
      render: (row) => <span className="text-sm text-on-surface-variant">{row.product.unit}</span>,
    },
    {
      key: 'price',
      header: 'Precio',
      align: 'right',
      sortable: true,
      sortValue: (row) => row.product.price ?? 0,
      render: (row) => (
        <span className="font-mono text-sm tabular-nums text-on-surface">
          {row.product.price === undefined ? '—' : formatCurrency(row.product.price)}
        </span>
      ),
    },
    {
      key: 'stock',
      header: 'Existencia',
      align: 'right',
      sortable: true,
      sortValue: (row) => row.stock,
      render: (row) => (
        <span className="font-mono text-sm tabular-nums">
          {formatQuantity(row.stock, row.product.unit)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Estado',
      sortable: true,
      sortValue: (row) => row.status,
      render: (row) =>
        row.product.active ? (
          <StatusBadge status={row.status} />
        ) : (
          <Badge tone="warning">Inactivo</Badge>
        ),
    },
    {
      key: 'actions',
      header: 'Acciones',
      align: 'right',
      render: (row) => (
        <div className="flex items-center justify-end gap-1">
          <Link
            to={`/productos/${row.product.sku}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-low hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label={`Ver ${row.product.name}`}
          >
            <Eye className="h-4 w-4" aria-hidden />
          </Link>
          <button
            type="button"
            onClick={() => openEdit(row.product)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-low hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label={`Editar ${row.product.name}`}
          >
            <Pencil className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => {
              toggleProductActive(row.product.id)
              pushToast(
                row.product.active ? 'Producto desactivado.' : 'Producto reactivado.',
                'info',
              )
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-low hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label={
              row.product.active ? `Desactivar ${row.product.name}` : `Activar ${row.product.name}`
            }
          >
            <Power className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => void handleDelete(row.product)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-on-surface-variant hover:bg-error-container hover:text-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error"
            aria-label={`Eliminar ${row.product.name}`}
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>
        </div>
      ),
    },
  ]

  const clearFilters = () => {
    setSearch('')
    setCategory('all')
    setState('active')
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-on-surface">Catálogo de productos</h2>
          <p className="text-sm text-on-surface-variant">
            {formatNumber(data.products.length)} SKUs ·{' '}
            {formatNumber(data.products.filter((p) => p.active).length)} activos
          </p>
        </div>
        <Button onClick={openCreate}>
          <PackagePlus className="h-4 w-4" aria-hidden />
          Nuevo producto
        </Button>
      </div>

      <section className="overflow-hidden rounded-xl bg-surface-lowest">
        <div className="flex flex-col gap-4 border-b border-outline-variant/60 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Tags className="h-4 w-4 text-outline" aria-hidden />
              <h2 className="text-sm font-semibold text-on-surface">Productos</h2>
              <span className="text-xs text-on-surface-variant">
                {formatNumber(rows.length)} resultados
              </span>
            </div>
            <SearchInput
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar SKU, producto o código de barras..."
              aria-label="Buscar productos"
              wrapperClassName="w-full sm:w-80"
            />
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
            label="Filtrar por estado del catálogo"
            value={state}
            onChange={setState}
            options={[
              {
                value: 'active',
                label: 'Activos',
                count: stateCounts.active,
              },
              {
                value: 'inactive',
                label: 'Inactivos',
                count: stateCounts.inactive,
              },
              { value: 'all', label: 'Todos', count: stateCounts.all },
            ]}
          />

          {(search || category !== 'all' || state !== 'active') && (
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
          caption="Catálogo de productos"
          empty={
            <EmptyState
              icon={Tags}
              title="No hay productos con esos filtros"
              description="Prueba otra búsqueda o crea un producto nuevo."
              action={
                <Button variant="secondary" size="sm" onClick={openCreate}>
                  Nuevo producto
                </Button>
              }
            />
          }
          mobileRender={(row) => (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-on-surface-variant">{row.product.sku}</span>
                <StatusBadge status={row.status} />
              </div>
              <Link
                to={`/productos/${row.product.sku}`}
                className="text-sm font-medium text-on-surface"
              >
                {row.product.name}
              </Link>
              <div className="flex items-center justify-between text-xs text-on-surface-variant">
                <span>
                  {row.product.price === undefined ? '—' : formatCurrency(row.product.price)} ·{' '}
                  {getCategoryLabel(data.categories, row.product.categoryId)}
                </span>
                <span className="font-mono tabular-nums">
                  {formatQuantity(row.stock, row.product.unit)}
                </span>
              </div>
            </div>
          )}
        />

        <Pagination
          page={pagination.page}
          pageSize={pagination.pageSize}
          total={pagination.total}
          onPageChange={pagination.setPage}
          itemLabel="productos"
        />
      </section>

      <ProductForm open={formOpen} product={editing} onClose={() => setFormOpen(false)} />
    </div>
  )
}
