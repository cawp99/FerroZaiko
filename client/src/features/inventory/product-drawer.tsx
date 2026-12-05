import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownToLine, MapPin } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Modal } from '@/components/ui/modal'
import { MovementBadge } from '@/components/domain/movement-badge'
import { StatusBadge } from '@/components/domain/status-badge'
import { buttonClass } from '@/components/ui/button-styles'
import { getCategoryLabel } from '@/domain/catalog'
import {
  buildKardex,
  getStockByWarehouse,
  getStockTotal,
  getStatusForProduct,
  isCriticalStock,
} from '@/domain/selectors'
import { formatCurrency, formatDateTime } from '@/lib/format'
import { formatQuantity, formatSignedQuantity } from '@/domain/units'
import { useInventoryStore } from '@/store/useInventoryStore'
import type { Product } from '@/domain/types'

interface ProductDrawerProps {
  product: Product | null
  onClose: () => void
}

export function ProductDrawer({ product, onClose }: ProductDrawerProps) {
  const data = useInventoryStore((state) => state.data)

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
  const status = product ? getStatusForProduct(product, new Map([[product.id, total]])) : 'normal'
  const warehouses = product ? getStockByWarehouse(data.stock, product.id) : []
  const kardex = useMemo(
    () => (product ? buildKardex(product, data.movements, total) : []),
    [data.movements, product, total],
  )
  const recentKardex = [...kardex].reverse().slice(0, 12)

  return (
    <Modal
      open={Boolean(product)}
      onClose={onClose}
      title={product?.name ?? 'Producto'}
      description={product ? `${product.sku} · ${product.brand}` : undefined}
      variant="drawer"
      footer={
        product ? (
          <>
            <button type="button" onClick={onClose} className={buttonClass('secondary', 'md')}>
              Cerrar
            </button>
            <Link
              to={`/movimientos/nuevo?producto=${encodeURIComponent(product.sku)}&tipo=${
                status === 'normal' ? 'salida' : 'ingreso'
              }`}
              className={buttonClass('primary', 'md')}
            >
              <ArrowDownToLine className="h-4 w-4" aria-hidden />
              {status === 'normal' ? 'Registrar salida' : 'Reponer stock'}
            </Link>
          </>
        ) : null
      }
    >
      {product ? (
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={status} critical={isCriticalStock(total, product.minStock)} />
            <Badge tone="neutral">{getCategoryLabel(data.categories, product.categoryId)}</Badge>
            {!product.active ? <Badge tone="warning">Inactivo</Badge> : null}
          </div>

          <section className="grid grid-cols-2 gap-4 rounded-lg bg-surface-low p-4">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-on-surface-variant">Existencia total</span>
              <span className="font-mono text-lg font-semibold tabular-nums">
                {formatQuantity(total, product.unit)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-on-surface-variant">Mínimo / reorden</span>
              <span className="font-mono text-sm tabular-nums">
                {formatQuantity(product.minStock, product.unit)} /{' '}
                {product.reorderPoint === undefined
                  ? '—'
                  : formatQuantity(product.reorderPoint, product.unit)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-on-surface-variant">Costo</span>
              <span className="font-mono text-sm tabular-nums">
                {product.cost === undefined ? '—' : formatCurrency(product.cost)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-on-surface-variant">Precio venta</span>
              <span className="font-mono text-sm tabular-nums">
                {product.price === undefined ? '—' : formatCurrency(product.price)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-on-surface-variant">Proveedor</span>
              <span className="text-sm">
                {product.supplierId ? (supplierMap.get(product.supplierId)?.name ?? '—') : '—'}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-on-surface-variant">Código de barras</span>
              <span className="font-mono text-xs tabular-nums">{product.barcode ?? '—'}</span>
            </div>
          </section>

          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-on-surface">Existencias por almacén</h3>
            <ul className="flex flex-col divide-y divide-outline-variant/40 rounded-lg border border-outline-variant/60">
              {warehouses.length === 0 ? (
                <li className="px-4 py-3 text-sm text-on-surface-variant">Sin existencias.</li>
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
                        {warehouse?.name ?? record.warehouseId}
                      </span>
                      <span className="font-mono text-sm tabular-nums">
                        {formatQuantity(record.qty, product.unit)}
                      </span>
                    </li>
                  )
                })
              )}
            </ul>
          </section>

          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-on-surface">Kardex reciente</h3>
              <span className="text-xs text-on-surface-variant">Últimos 12 movimientos</span>
            </div>
            {recentKardex.length === 0 ? (
              <p className="rounded-lg border border-outline-variant/60 px-4 py-6 text-center text-sm text-on-surface-variant">
                Este producto aún no tiene movimientos registrados.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-outline-variant/60">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Kardex de {product.name}</caption>
                  <thead>
                    <tr className="border-b border-outline-variant/60 bg-surface-low text-xs text-on-surface-variant">
                      <th scope="col" className="px-3 py-2 font-medium">
                        Fecha
                      </th>
                      <th scope="col" className="px-3 py-2 font-medium">
                        Tipo
                      </th>
                      <th scope="col" className="px-3 py-2 text-right font-medium">
                        Cantidad
                      </th>
                      <th scope="col" className="px-3 py-2 text-right font-medium">
                        Saldo
                      </th>
                      <th scope="col" className="px-3 py-2 font-medium">
                        Referencia
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/40">
                    {recentKardex.map((row) => (
                      <tr key={row.movement.id}>
                        <td className="whitespace-nowrap px-3 py-2 text-xs text-on-surface-variant">
                          {formatDateTime(row.movement.createdAt)}
                          <span className="block text-[10px]">
                            {userMap.get(row.movement.userId)?.name}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <MovementBadge type={row.movement.type} />
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right font-mono text-xs tabular-nums">
                          {formatSignedQuantity(row.signedQty, product.unit)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right font-mono text-xs tabular-nums">
                          {formatQuantity(row.balance, product.unit)}
                        </td>
                        <td className="px-3 py-2 text-xs text-on-surface-variant">
                          {row.movement.reference ??
                            row.movement.reason ??
                            row.movement.observations}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <p className="text-xs text-on-surface-variant">
            Los ingresos suman existencias, las salidas las restan y los ajustes corrigen el conteo
            físico. Las cantidades de los movimientos son siempre positivas.
          </p>
        </div>
      ) : null}
    </Modal>
  )
}
