import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowLeftRight,
  MapPin,
  PackageSearch,
  Pencil,
  TrendingUp,
  Warehouse,
} from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { buttonClass } from '@/components/ui/button-styles'
import { Badge } from '@/components/ui/badge'
import { StatusBadge } from '@/components/domain/status-badge'
import { MovementBadge } from '@/components/domain/movement-badge'
import { EmptyState } from '@/components/ui/empty-state'
import { getCategoryLabel } from '@/domain/catalog'
import {
  buildKardex,
  getStockByWarehouse,
  getStockTotal,
  getStatus,
  getValuation,
  isCriticalStock,
} from '@/domain/selectors'
import { formatCurrency, formatDateTime, formatNumber, formatPercent } from '@/lib/format'
import { formatQuantity, formatSignedQuantity } from '@/domain/units'
import { useInventoryStore } from '@/store/useInventoryStore'
import { ProductForm } from '@/features/products/product-form'
import type { Product } from '@/domain/types'

export function ProductDetailPage() {
  const { sku } = useParams<{ sku: string }>()
  const data = useInventoryStore((state) => state.data)
  const [editing, setEditing] = useState(false)

  const product = useMemo(
    () =>
      data.products.find(
        (item) => item.sku.toLowerCase() === decodeURIComponent(sku ?? '').toLowerCase(),
      ) ?? null,
    [data.products, sku],
  )

  const warehouseMap = useMemo(
    () => new Map(data.warehouses.map((warehouse) => [warehouse.id, warehouse])),
    [data.warehouses],
  )
  const supplierMap = useMemo(
    () => new Map(data.suppliers.map((supplier) => [supplier.id, supplier])),
    [data.suppliers],
  )
  const userMap = useMemo(() => new Map(data.users.map((user) => [user.id, user])), [data.users])

  const total = product ? getStockTotal(data.stock, product.id) : 0
  const status = product ? getStatus(total, product.minStock) : 'normal'
  const warehouses = product ? getStockByWarehouse(data.stock, product.id) : []
  const kardex = useMemo(
    () => (product ? buildKardex(product, data.movements, total) : []),
    [data.movements, product, total],
  )
  const rows = useMemo(() => [...kardex].reverse(), [kardex])
  const stockValue = product ? total * (product.cost ?? 0) : 0
  const coverage = product ? (product.minStock > 0 ? total / product.minStock : 0) : 0
  const recentSales = product
    ? data.movements.filter(
        (movement) => movement.productId === product.id && movement.type === 'salida',
      ).length
    : 0
  const valuationShare =
    product && data.products.length > 0
      ? stockValue / Math.max(1, getValuation(data.products, data.stock))
      : 0

  if (!product) {
    return (
      <Card>
        <EmptyState
          icon={PackageSearch}
          title="Producto no encontrado"
          description={`No existe un producto con el SKU ${sku ?? ''}.`}
          action={
            <Link to="/productos" className={buttonClass('primary', 'sm')}>
              Volver al catálogo
            </Link>
          }
        />
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-2">
          <Link
            to="/productos"
            className="inline-flex items-center gap-2 text-sm text-on-surface-variant hover:text-on-surface"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Catálogo de productos
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-semibold text-on-surface">{product.name}</h2>
            {product.active ? (
              <StatusBadge status={status} critical={isCriticalStock(total, product.minStock)} />
            ) : (
              <Badge tone="warning">Inactivo</Badge>
            )}
          </div>
          <p className="font-mono text-sm text-on-surface-variant">
            {product.sku}
            {product.brand ? ` · ${product.brand}` : ''} ·{' '}
            {getCategoryLabel(data.categories, product.categoryId)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setEditing(true)}>
            <Pencil className="h-4 w-4" aria-hidden />
            Editar
          </Button>
          <Link
            to={`/movimientos/nuevo?producto=${encodeURIComponent(product.sku)}&tipo=${
              status === 'normal' ? 'salida' : 'ingreso'
            }`}
            className={buttonClass('primary', 'md')}
          >
            <ArrowLeftRight className="h-4 w-4" aria-hidden />
            Registrar movimiento
          </Link>
        </div>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="flex flex-col gap-1">
          <span className="text-xs text-on-surface-variant">Existencia total</span>
          <span className="font-mono text-2xl font-semibold tabular-nums text-on-surface">
            {formatQuantity(total, product.unit)}
          </span>
          <span className="text-xs text-on-surface-variant">
            Mínimo {formatQuantity(product.minStock, product.unit)}
          </span>
        </Card>
        <Card className="flex flex-col gap-1">
          <span className="text-xs text-on-surface-variant">Valor a costo</span>
          <span className="font-mono text-2xl font-semibold tabular-nums text-on-surface">
            {formatCurrency(stockValue)}
          </span>
          <span className="text-xs text-on-surface-variant">
            {formatPercent(Math.min(1, valuationShare))} de la valorización total
          </span>
        </Card>
        <Card className="flex flex-col gap-1">
          <span className="text-xs text-on-surface-variant">Cobertura vs. mínimo</span>
          <span className="font-mono text-2xl font-semibold tabular-nums text-on-surface">
            {formatNumber(coverage)}×
          </span>
          <span className="text-xs text-on-surface-variant">
            {status === 'normal' ? 'Nivel saludable' : 'Requiere reposición'}
          </span>
        </Card>
        <Card className="flex flex-col gap-1">
          <span className="text-xs text-on-surface-variant">Salidas históricas</span>
          <span className="font-mono text-2xl font-semibold tabular-nums text-on-surface">
            {formatNumber(recentSales)}
          </span>
          <span className="text-xs text-on-surface-variant">Movimientos de venta o consumo</span>
        </Card>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <Card className="flex flex-col gap-4">
          <h3 className="text-base font-semibold text-on-surface">Ficha del producto</h3>
          <dl className="flex flex-col gap-3 text-sm">
            <Row
              label="Costo unitario"
              value={product.cost === undefined ? '—' : formatCurrency(product.cost)}
              mono
            />
            <Row
              label="Precio de venta"
              value={product.price === undefined ? '—' : formatCurrency(product.price)}
              mono
            />
            <Row
              label="Proveedor"
              value={product.supplierId ? (supplierMap.get(product.supplierId)?.name ?? '—') : '—'}
            />
            <Row
              label="Tiempo de entrega"
              value={
                product.supplierId
                  ? `${supplierMap.get(product.supplierId)?.leadTimeDays ?? '—'} días`
                  : '—'
              }
            />
            <Row
              label="Punto de reorden"
              value={
                product.reorderPoint === undefined
                  ? '—'
                  : formatQuantity(product.reorderPoint, product.unit)
              }
              mono
            />
            <Row
              label="Cantidad de reorden"
              value={
                product.reorderQty === undefined
                  ? '—'
                  : formatQuantity(product.reorderQty, product.unit)
              }
              mono
            />
            <Row label="Código de barras" value={product.barcode ?? '—'} mono />
          </dl>
        </Card>

        <Card className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Warehouse className="h-4 w-4 text-primary" aria-hidden />
            <h3 className="text-base font-semibold text-on-surface">Existencias por almacén</h3>
          </div>
          <ul className="flex flex-col divide-y divide-outline-variant/40 rounded-lg border border-outline-variant/60">
            {warehouses.length === 0 ? (
              <li className="px-4 py-4 text-sm text-on-surface-variant">
                Sin existencias registradas.
              </li>
            ) : (
              warehouses.map((record) => {
                const warehouse = warehouseMap.get(record.warehouseId)
                return (
                  <li
                    key={record.warehouseId}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <span className="flex items-center gap-2 text-sm text-on-surface">
                      <MapPin className="h-4 w-4 text-outline" aria-hidden />
                      <span className="flex flex-col">{warehouse?.name ?? record.warehouseId}</span>
                    </span>
                    <span className="font-mono text-sm tabular-nums">
                      {formatQuantity(record.qty, product.unit)}
                    </span>
                  </li>
                )
              })
            )}
          </ul>
        </Card>

        <Card className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-primary" aria-hidden />
            <h3 className="text-base font-semibold text-on-surface">Salud del inventario</h3>
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-on-surface-variant">Existencia</span>
              <span className="font-mono tabular-nums">{formatQuantity(total, product.unit)}</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container-high">
              <div
                className={
                  status === 'normal'
                    ? 'h-full rounded-full bg-primary'
                    : status === 'bajo'
                      ? 'h-full rounded-full bg-secondary-container'
                      : 'h-full rounded-full bg-error'
                }
                style={{
                  width: `${
                    product.minStock > 0
                      ? Math.min(100, Math.round((total / (product.minStock * 2)) * 100))
                      : 100
                  }%`,
                }}
              />
            </div>
            <p className="text-xs text-on-surface-variant">
              La barra muestra la existencia frente al doble del mínimo configurado.
            </p>
          </div>
          <Link
            to={`/movimientos?q=${encodeURIComponent(product.sku)}`}
            className={buttonClass('secondary', 'sm', 'w-full')}
          >
            Ver movimientos del producto
          </Link>
        </Card>
      </div>

      <section className="overflow-hidden rounded-xl bg-surface-lowest">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/60 px-6 py-4">
          <div>
            <h3 className="text-lg font-semibold text-on-surface">Kardex</h3>
            <p className="text-sm text-on-surface-variant">
              {formatNumber(kardex.length)} movimientos · saldo calculado desde el historial
            </p>
          </div>
          <Badge tone="neutral">Unidad: {product.unit}</Badge>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            compact
            icon={ArrowLeftRight}
            title="Sin movimientos registrados"
            description="Registra una entrada, salida o ajuste para iniciar el kardex."
            action={
              <Link
                to={`/movimientos/nuevo?producto=${encodeURIComponent(product.sku)}&tipo=ingreso`}
                className={buttonClass('primary', 'sm')}
              >
                Registrar entrada
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full border-collapse text-left">
              <caption className="sr-only">Kardex de {product.name}</caption>
              <thead>
                <tr className="border-b border-outline-variant/60 bg-surface-low/60 text-xs font-medium text-on-surface-variant">
                  <th scope="col" className="px-4 py-3">
                    Fecha
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Folio
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Tipo
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Motivo
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Cantidad
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Saldo
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Responsable
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/40">
                {rows.map((row) => (
                  <tr key={row.movement.id} className="hover:bg-surface-low/50">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-on-surface-variant">
                      {formatDateTime(row.movement.createdAt)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs tabular-nums text-on-surface-variant">
                      {row.movement.folio}
                    </td>
                    <td className="px-4 py-3">
                      <MovementBadge type={row.movement.type} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-sm text-on-surface">
                          {row.movement.reason ?? 'Sin motivo'}
                        </span>
                        {row.movement.reference ? (
                          <span className="text-xs text-on-surface-variant">
                            {row.movement.reference}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td
                      className={
                        row.signedQty > 0
                          ? 'whitespace-nowrap px-4 py-3 text-right font-mono text-sm tabular-nums text-success'
                          : 'whitespace-nowrap px-4 py-3 text-right font-mono text-sm tabular-nums text-error'
                      }
                    >
                      {formatSignedQuantity(row.signedQty, product.unit)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-sm tabular-nums text-on-surface">
                      {formatQuantity(row.balance, product.unit)}
                    </td>
                    <td className="px-4 py-3 text-sm text-on-surface-variant">
                      {userMap.get(row.movement.userId)?.name ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ProductForm open={editing} product={product as Product} onClose={() => setEditing(false)} />
    </div>
  )
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-on-surface-variant">{label}</dt>
      <dd
        className={
          mono ? 'font-mono text-xs tabular-nums text-on-surface' : 'text-sm text-on-surface'
        }
      >
        {value}
      </dd>
    </div>
  )
}
