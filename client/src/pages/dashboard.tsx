import { useEffect, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeftRight,
  Boxes,
  Download,
  PackageSearch,
  PackageX,
  RefreshCw,
} from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/card'
import { KpiCard } from '@/components/ui/kpi-card'
import { Button } from '@/components/ui/button'
import { buttonClass } from '@/components/ui/button-styles'
import { StatusBadge } from '@/components/domain/status-badge'
import { MovementBadge } from '@/components/domain/movement-badge'
import { DataTable, type Column } from '@/components/ui/data-table'
import {
  getAlerts,
  getCategoryStats,
  getStatusCounts,
  getStatusForProduct,
  getStockMap,
  getTodayStats,
  getRetailValuation,
  isCriticalStock,
} from '@/domain/selectors'
import { formatCurrency, formatNumber, formatPercent, formatTime } from '@/lib/format'
import { formatQuantity, formatSignedQuantity } from '@/domain/units'
import { signedQuantity } from '@/domain/movements'
import { useInventoryStore } from '@/store/useInventoryStore'
import { useToastStore } from '@/store/useToastStore'
import { downloadCsv } from '@/lib/csv'
import { cn } from '@/lib/cn'
import type { Movement } from '@/domain/types'

export function DashboardPage() {
  const data = useInventoryStore((state) => state.data)
  const refresh = useInventoryStore((state) => state.refresh)
  const isRefreshing = useInventoryStore((state) => state.isRefreshing)
  const kpis = useInventoryStore((state) => state.kpis)
  const kpisError = useInventoryStore((state) => state.kpisError)
  const loadKpis = useInventoryStore((state) => state.loadKpis)
  const navigate = useNavigate()
  const pushToast = useToastStore((state) => state.push)

  const stockMap = useMemo(() => getStockMap(data.stock), [data.stock])
  const valuation = useMemo(
    () => getRetailValuation(data.products, data.stock),
    [data.products, data.stock],
  )
  const today = useMemo(() => getTodayStats(data.movements), [data.movements])
  const alerts = useMemo(() => getAlerts(data.products, data.stock), [data.products, data.stock])
  const statusCounts = useMemo(
    () => getStatusCounts(data.products, data.stock),
    [data.products, data.stock],
  )
  const categoryStats = useMemo(() => getCategoryStats(data), [data])
  const criticalLowCount = alerts.filter((product) => {
    const qty = stockMap.get(product.id) ?? 0
    return (
      getStatusForProduct(product, stockMap) === 'bajo' && isCriticalStock(qty, product.minStock)
    )
  }).length
  const activeProducts = data.products.filter((product) => product.active).length
  const todayMovements = today.entradas.count + today.salidas.count + today.ajustes.count
  const recentMovements = useMemo(
    () =>
      [...data.movements]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 6),
    [data.movements],
  )
  const productMap = useMemo(
    () => new Map(data.products.map((product) => [product.id, product])),
    [data.products],
  )
  const userMap = useMemo(() => new Map(data.users.map((user) => [user.id, user])), [data.users])

  useEffect(() => {
    void loadKpis()
  }, [loadKpis])

  const handleRefresh = async () => {
    await Promise.all([refresh(), loadKpis()])
    pushToast('Dashboard actualizado.')
  }

  const generateReorderOrder = () => {
    if (alerts.length === 0) {
      pushToast('No hay artículos por reponer.', 'info')
      return
    }
    const rows: Array<Array<string | number>> = [
      ['SKU', 'Producto', 'Existencia', 'Mínimo', 'Sugerido', 'Unidad'],
      ...alerts.map((product) => [
        product.sku,
        product.name,
        stockMap.get(product.id) ?? 0,
        product.minStock,
        Math.max(product.minStock - (stockMap.get(product.id) ?? 0), 0),
        product.unit,
      ]),
    ]
    downloadCsv('orden-reposicion.csv', rows)
    pushToast(`Orden de reposición generada con ${alerts.length} artículos.`)
  }

  const movementColumns: Column<Movement>[] = [
    {
      key: 'time',
      header: 'Hora',
      render: (movement) => (
        <span className="font-mono text-xs tabular-nums text-on-surface-variant">
          {formatTime(movement.createdAt)}
        </span>
      ),
    },
    {
      key: 'sku',
      header: 'SKU',
      render: (movement) => (
        <span className="font-mono text-xs tabular-nums text-on-surface-variant">
          {productMap.get(movement.productId)?.sku ?? '—'}
        </span>
      ),
    },
    {
      key: 'product',
      header: 'Producto',
      render: (movement) => productMap.get(movement.productId)?.name ?? 'Producto eliminado',
    },
    {
      key: 'type',
      header: 'Tipo',
      render: (movement) => <MovementBadge type={movement.type} />,
    },
    {
      key: 'qty',
      header: 'Cantidad',
      align: 'right',
      render: (movement) => {
        const product = productMap.get(movement.productId)
        return (
          <span className="font-mono text-sm tabular-nums text-on-surface">
            {formatSignedQuantity(signedQuantity(movement), product?.unit ?? 'pieza')}
          </span>
        )
      },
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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-on-surface">Resumen operativo</h2>
          <p className="text-sm text-on-surface-variant">
            Productos, movimientos y alertas del inventario al día de hoy.
          </p>
        </div>
        <Button variant="secondary" onClick={handleRefresh} disabled={isRefreshing}>
          <RefreshCw className={cn('h-4 w-4', isRefreshing && 'animate-spin')} aria-hidden />
          {isRefreshing ? 'Actualizando…' : 'Actualizar dashboard'}
        </Button>
      </div>

      <section
        aria-label="Métricas principales"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <KpiCard
          label="Total de productos"
          value={formatNumber(kpis?.totalProducts ?? activeProducts)}
          hint={`${data.categories.length} categorías · ${formatCurrency(valuation)} a precio de venta`}
          icon={Boxes}
        />
        <KpiCard
          label="Total de movimientos"
          value={formatNumber(kpis?.totalMovements ?? data.movements.length)}
          hint={`${formatNumber(kpis?.movementsToday ?? todayMovements)} registrados hoy`}
          icon={ArrowLeftRight}
        />
        <KpiCard
          label="Sin stock"
          value={formatNumber(kpis?.outOfStock ?? statusCounts.sin_stock)}
          hint="Productos sin unidades disponibles"
          icon={PackageX}
          iconClassName="text-error"
          valueClassName="text-error"
        />
        <KpiCard
          label="Stock bajo"
          value={formatNumber(kpis?.lowStock ?? statusCounts.bajo)}
          hint={`${criticalLowCount} en nivel crítico`}
          icon={AlertTriangle}
          iconClassName="text-secondary"
          valueClassName="text-secondary"
        />
      </section>

      {kpisError ? (
        <p
          role="status"
          className="rounded-lg border border-outline-variant/60 bg-surface-low px-4 py-3 text-sm text-on-surface-variant"
        >
          No se pudieron cargar los KPIs del servidor; se muestran cálculos locales. {kpisError}
        </p>
      ) : null}

      <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <Card className="flex flex-col gap-6 lg:col-span-7">
          <CardHeader
            title="Existencias por categoría"
            description={`${formatNumber(data.products.length)} SKUs activos distribuidos en ${data.categories.length} categorías`}
            action={
              <Link to="/productos" className={buttonClass('tertiary', 'sm')}>
                Ver catálogo
              </Link>
            }
          />
          <div className="flex flex-col gap-4">
            {categoryStats.map((stat) => (
              <div key={stat.category.id} className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-on-surface">
                    {stat.category.name}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-on-surface-variant">
                    {formatNumber(stat.skuCount)} SKUs · {formatPercent(stat.optimalPercent)} óptimo
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container-high">
                  <div
                    className={
                      stat.optimalPercent >= 0.9
                        ? 'h-full rounded-full bg-primary'
                        : 'h-full rounded-full bg-secondary-container'
                    }
                    style={{ width: `${Math.round(stat.optimalPercent * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="flex flex-col gap-4 lg:col-span-5">
          <CardHeader
            title="Reposición urgente"
            description={`${alerts.length} artículos requieren reposición`}
            action={
              <Link to="/inventario?estado=alertas" className={buttonClass('tertiary', 'sm')}>
                Ver {alerts.length} alertas de stock
              </Link>
            }
          />
          <ul className="divide-y divide-outline-variant/40">
            {alerts.slice(0, 5).map((product) => (
              <li key={product.id} className="flex items-center justify-between gap-3 py-3">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate text-sm font-medium text-on-surface">
                    {product.name}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-on-surface-variant">
                    {product.sku} · Quedan{' '}
                    {formatQuantity(stockMap.get(product.id) ?? 0, product.unit)}
                  </span>
                </div>
                <StatusBadge
                  status={getStatusForProduct(product, stockMap)}
                  critical={isCriticalStock(stockMap.get(product.id) ?? 0, product.minStock)}
                />
              </li>
            ))}
          </ul>
          <Button variant="secondary" className="w-full" onClick={generateReorderOrder}>
            <Download className="h-4 w-4" aria-hidden />
            Generar orden de reposición
          </Button>
        </Card>
      </section>

      <section className="overflow-hidden rounded-xl bg-surface-lowest">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/60 px-6 py-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-semibold text-on-surface">Últimos movimientos</h2>
            <p className="text-sm text-on-surface-variant">
              Entradas, salidas y ajustes registrados recientemente
            </p>
          </div>
          <Link to="/movimientos" className="text-sm font-medium text-primary hover:underline">
            Ver historial completo
          </Link>
        </div>
        <DataTable
          columns={movementColumns}
          rows={recentMovements}
          rowKey={(movement) => movement.id}
          caption="Últimos movimientos registrados"
          empty={
            <div className="px-6 py-10 text-center text-sm text-on-surface-variant">
              Aún no hay movimientos registrados.
            </div>
          }
          mobileRender={(movement) => {
            const product = productMap.get(movement.productId)
            return (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-on-surface-variant">{product?.sku}</span>
                  <MovementBadge type={movement.type} />
                </div>
                <span className="text-sm font-medium">{product?.name}</span>
                <div className="flex items-center justify-between text-xs text-on-surface-variant">
                  <span>{formatTime(movement.createdAt)}</span>
                  <span className="font-mono tabular-nums">
                    {formatSignedQuantity(signedQuantity(movement), product?.unit ?? 'pieza')}
                  </span>
                </div>
              </div>
            )
          }}
        />
      </section>

      {alerts.length === 0 ? (
        <Card className="flex items-center gap-3 text-sm text-on-surface-variant">
          <PackageSearch className="h-5 w-5 text-success" aria-hidden />
          Todo el inventario está por encima del mínimo. No hay reposiciones pendientes.
        </Card>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline-variant/60 bg-surface-lowest px-6 py-4">
        <p className="text-sm text-on-surface-variant">
          ¿Necesitas revisar la operación completa? Consulta el historial y los reportes del
          periodo.
        </p>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => navigate('/movimientos')}>
            Ver movimientos
          </Button>
          <Button size="sm" onClick={() => navigate('/reportes')}>
            Abrir reportes
          </Button>
        </div>
      </div>
    </div>
  )
}
