import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, Barcode, PackageSearch, Search, Tag, Warehouse } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { buttonClass } from '@/components/ui/button-styles'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { SearchInput } from '@/components/ui/search-input'
import { StatusBadge } from '@/components/domain/status-badge'
import { getCategoryLabel } from '@/domain/catalog'
import {
  getDefaultWarehouse,
  getStatusForProduct,
  getStockMap,
  isCriticalStock,
  searchProducts,
} from '@/domain/selectors'
import { formatCurrency } from '@/lib/format'
import { formatQuantity } from '@/domain/units'
import { useInventoryStore } from '@/store/useInventoryStore'
import { cn } from '@/lib/cn'

const RESULT_LIMIT = 12
const EXAMPLE_SKU = 'FER-1042'

export function SearchPage() {
  const data = useInventoryStore((state) => state.data)
  const [searchParams, setSearchParams] = useSearchParams()
  const initialQuery = (searchParams.get('q') ?? searchParams.get('codigo') ?? '').trim()
  const [query, setQuery] = useState(initialQuery)
  const [submitted, setSubmitted] = useState(initialQuery)
  const [selectedId, setSelectedId] = useState('')

  // Sincroniza la búsqueda cuando se llega desde el topbar o un enlace directo.
  /* oxlint-disable react/set-state-in-effect */
  useEffect(() => {
    const next = (searchParams.get('q') ?? searchParams.get('codigo') ?? '').trim()
    setQuery(next)
    setSubmitted(next)
    setSelectedId('')
  }, [searchParams])
  /* oxlint-enable react/set-state-in-effect */

  const stockMap = useMemo(() => getStockMap(data.stock), [data.stock])
  const categoryMap = useMemo(
    () => new Map(data.categories.map((category) => [category.id, category.name])),
    [data.categories],
  )
  const supplierMap = useMemo(
    () => new Map(data.suppliers.map((supplier) => [supplier.id, supplier.name])),
    [data.suppliers],
  )
  const warehouseMap = useMemo(
    () => new Map(data.warehouses.map((warehouse) => [warehouse.id, warehouse.name])),
    [data.warehouses],
  )
  const defaultWarehouse = getDefaultWarehouse(data)

  const matches = useMemo(
    () => (submitted ? searchProducts(data.products, submitted) : []),
    [data.products, submitted],
  )
  const selected = matches.find((product) => product.id === selectedId) ?? matches[0] ?? null
  const selectedTotal = selected ? (stockMap.get(selected.id) ?? 0) : 0
  const selectedStatus = selected ? getStatusForProduct(selected, stockMap) : 'normal'
  const selectedCategory = selected
    ? (categoryMap.get(selected.categoryId) ??
      getCategoryLabel(data.categories, selected.categoryId))
    : ''
  const selectedSupplier = selected?.supplierId
    ? (supplierMap.get(selected.supplierId) ?? 'Proveedor sin nombre')
    : '—'
  const selectedWarehouse =
    (defaultWarehouse && warehouseMap.get(defaultWarehouse)) ?? 'Almacén principal'

  const runSearch = (term: string) => {
    const next = term.trim()
    setQuery(next)
    setSubmitted(next)
    setSelectedId('')
    setSearchParams(next ? { q: next } : {}, { replace: true })
  }

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    runSearch(query)
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-lg font-semibold text-on-surface">Buscar producto</h2>
        <p className="text-sm text-on-surface-variant">
          Consulta por SKU, código de barras o nombre y registra el movimiento desde la misma ficha.
        </p>
      </div>

      <Card className="flex flex-col gap-3">
        <form role="search" onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
          <SearchInput
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Ej. FER-1042, 750100000042 o taladro"
            aria-label="Buscar producto por código"
            wrapperClassName="flex-1"
          />
          <Button type="submit" className="sm:w-auto">
            <Search className="h-4 w-4" aria-hidden />
            Buscar
          </Button>
        </form>
        <p className="text-xs text-on-surface-variant">
          Presiona{' '}
          <kbd className="rounded border border-outline-variant bg-surface-low px-1 py-0.5 font-mono text-[10px]">
            Enter
          </kbd>{' '}
          para buscar. La coincidencia exacta por código aparece primero.
        </p>
      </Card>

      {!submitted ? (
        <Card>
          <EmptyState
            icon={Search}
            title="Busca un producto por código"
            description={`Escribe el SKU, el código de barras o parte del nombre. Puedes empezar con ${EXAMPLE_SKU}.`}
            action={
              <Button variant="secondary" size="sm" onClick={() => runSearch(EXAMPLE_SKU)}>
                Probar con {EXAMPLE_SKU}
              </Button>
            }
          />
        </Card>
      ) : null}

      {submitted && matches.length === 0 ? (
        <Card>
          <EmptyState
            icon={PackageSearch}
            title="No encontramos ese código"
            description={`No hay productos que coincidan con “${submitted}”. Revisa el código o intenta con otro término.`}
            action={
              <Button variant="secondary" size="sm" onClick={() => runSearch('')}>
                Limpiar búsqueda
              </Button>
            }
          />
        </Card>
      ) : null}

      {matches.length > 1 ? (
        <Card className="flex flex-col gap-3">
          <CardHeader
            title={`${matches.length} coincidencias`}
            description="Selecciona el producto correcto para ver su ficha."
          />
          <ul className="flex flex-col divide-y divide-outline-variant/40">
            {matches.slice(0, RESULT_LIMIT).map((product) => {
              const total = stockMap.get(product.id) ?? 0
              const status = getStatusForProduct(product, stockMap)
              const active = product.id === selected?.id
              return (
                <li key={product.id}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedId(product.id)}
                    className={cn(
                      'flex w-full flex-wrap items-center justify-between gap-3 rounded-lg px-3 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                      active ? 'bg-surface-low' : 'hover:bg-surface-low/60',
                    )}
                  >
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="font-mono text-xs tabular-nums text-on-surface-variant">
                        {product.sku}
                      </span>
                      <span className="truncate text-sm font-medium text-on-surface">
                        {product.name}
                      </span>
                      <span className="text-xs text-on-surface-variant">
                        {categoryMap.get(product.categoryId) ?? product.categoryId}
                        {product.brand ? ` · ${product.brand}` : ''}
                        {!product.active ? ' · Inactivo' : ''}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-3">
                      <span className="font-mono text-sm tabular-nums text-on-surface">
                        {formatQuantity(total, product.unit)}
                      </span>
                      <StatusBadge
                        status={status}
                        critical={isCriticalStock(total, product.minStock)}
                      />
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          {matches.length > RESULT_LIMIT ? (
            <p className="text-xs text-on-surface-variant">
              Mostrando los primeros {RESULT_LIMIT} resultados. Refina la búsqueda para ver el
              resto.
            </p>
          ) : null}
        </Card>
      ) : null}

      {selected ? (
        <Card className="flex flex-col gap-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs tabular-nums text-on-surface-variant">
                  {selected.sku}
                </span>
                <StatusBadge
                  status={selectedStatus}
                  critical={isCriticalStock(selectedTotal, selected.minStock)}
                />
                <Badge tone="neutral">{selectedCategory}</Badge>
                {!selected.active ? <Badge tone="warning">Inactivo</Badge> : null}
              </div>
              <h3 className="font-display text-2xl font-bold text-on-surface">{selected.name}</h3>
              <p className="text-sm text-on-surface-variant">
                {selected.brand ?? 'Sin marca'} · {selectedSupplier}
              </p>
            </div>
            <div className="flex min-w-36 flex-col gap-0.5 rounded-lg bg-surface-low px-5 py-4">
              <span className="text-xs text-on-surface-variant">Existencia actual</span>
              <span
                className={cn(
                  'font-display text-3xl font-bold tabular-nums',
                  selectedStatus === 'sin_stock'
                    ? 'text-error'
                    : selectedStatus === 'bajo'
                      ? 'text-secondary'
                      : 'text-on-surface',
                )}
              >
                {formatQuantity(selectedTotal, selected.unit)}
              </span>
              <span className="text-xs text-on-surface-variant">
                Mínimo {formatQuantity(selected.minStock, selected.unit)}
              </span>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-4 rounded-lg bg-surface-low p-4 sm:grid-cols-4">
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-on-surface-variant">Unidad</dt>
              <dd className="text-sm font-medium text-on-surface">{selected.unit}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-on-surface-variant">Punto de reorden</dt>
              <dd className="font-mono text-sm tabular-nums text-on-surface">
                {selected.reorderPoint === undefined
                  ? '—'
                  : formatQuantity(selected.reorderPoint, selected.unit)}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-on-surface-variant">Costo</dt>
              <dd className="font-mono text-sm tabular-nums text-on-surface">
                {selected.cost === undefined ? '—' : formatCurrency(selected.cost)}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-on-surface-variant">Precio venta</dt>
              <dd className="font-mono text-sm tabular-nums text-on-surface">
                {selected.price === undefined ? '—' : formatCurrency(selected.price)}
              </dd>
            </div>
          </dl>

          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="flex items-center gap-2 rounded-lg border border-outline-variant/60 px-3 py-2">
              <Barcode className="h-4 w-4 text-outline" aria-hidden />
              <div className="flex min-w-0 flex-col gap-0.5">
                <dt className="text-xs text-on-surface-variant">Código de barras</dt>
                <dd className="truncate font-mono text-xs tabular-nums text-on-surface">
                  {selected.barcode ?? '—'}
                </dd>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-outline-variant/60 px-3 py-2">
              <Tag className="h-4 w-4 text-outline" aria-hidden />
              <div className="flex min-w-0 flex-col gap-0.5">
                <dt className="text-xs text-on-surface-variant">Proveedor</dt>
                <dd className="truncate text-sm text-on-surface">{selectedSupplier}</dd>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-outline-variant/60 px-3 py-2">
              <Warehouse className="h-4 w-4 text-outline" aria-hidden />
              <div className="flex min-w-0 flex-col gap-0.5">
                <dt className="text-xs text-on-surface-variant">Almacén</dt>
                <dd className="truncate text-sm text-on-surface">{selectedWarehouse}</dd>
              </div>
            </div>
          </dl>

          {selectedStatus !== 'normal' ? (
            <p
              className={cn(
                'rounded-lg px-4 py-3 text-sm',
                selectedStatus === 'sin_stock'
                  ? 'bg-error-container text-on-error-container'
                  : 'bg-warning-container text-on-warning-container',
              )}
            >
              {selectedStatus === 'sin_stock'
                ? 'Este producto no tiene existencias. Registra un ingreso para reponerlo.'
                : `Está por debajo del mínimo (${formatQuantity(selected.minStock, selected.unit)}). Conviene reponerlo.`}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            {selected.active ? (
              <Link
                to={`/movimientos/nuevo?producto=${encodeURIComponent(selected.sku)}&tipo=${
                  selectedStatus === 'normal' ? 'salida' : 'ingreso'
                }`}
                className={buttonClass('primary', 'md')}
              >
                <ArrowRight className="h-4 w-4" aria-hidden />
                {selectedStatus === 'normal' ? 'Registrar salida' : 'Reponer stock'}
              </Link>
            ) : (
              <span className="text-sm text-on-surface-variant">
                Producto inactivo: reactívalo desde su ficha para mover existencias.
              </span>
            )}
            <Link
              to={`/productos/${encodeURIComponent(selected.sku)}`}
              className={buttonClass('secondary', 'md')}
            >
              Ver ficha completa
            </Link>
          </div>
        </Card>
      ) : null}
    </div>
  )
}
