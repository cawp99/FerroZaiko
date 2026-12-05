import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BarChart3, Download, PackageMinus, RotateCcw, TrendingUp, Wallet } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { buttonClass } from '@/components/ui/button-styles'
import { Card, CardHeader } from '@/components/ui/card'
import { BarChart } from '@/components/ui/chart'
import { FilterChips } from '@/components/ui/filter-chips'
import { KpiCard } from '@/components/ui/kpi-card'
import { getCategoryLabel } from '@/domain/catalog'
import {
  getCategoryStats,
  getDailyFlow,
  getDaysOfCoverage,
  getLowRotation,
  getRetailValuation,
  getRotationIndex,
  getShrinkage,
  getStockMap,
  getTopRotation,
  getTotalUnits,
  getValuation,
} from '@/domain/selectors'
import { formatQuantity } from '@/domain/units'
import { downloadCsv } from '@/lib/csv'
import { formatCurrency, formatNumber, formatPercent } from '@/lib/format'
import { useInventoryStore } from '@/store/useInventoryStore'
import { useToastStore } from '@/store/useToastStore'

const ANALYSIS_PERIODS = [
  { value: '7', label: '7 días' },
  { value: '30', label: '30 días' },
  { value: '90', label: '90 días' },
]

export function ReportsAnalysis() {
  const data = useInventoryStore((state) => state.data)
  const pushToast = useToastStore((state) => state.push)
  const [analysisDays, setAnalysisDays] = useState('7')

  const analysisPeriod = Number(analysisDays)

  const valuation = useMemo(
    () => getValuation(data.products, data.stock),
    [data.products, data.stock],
  )
  const retailValuation = useMemo(
    () => getRetailValuation(data.products, data.stock),
    [data.products, data.stock],
  )
  const totalUnits = useMemo(() => getTotalUnits(data.stock), [data.stock])
  const flow = useMemo(
    () => getDailyFlow(data.movements, analysisPeriod),
    [analysisPeriod, data.movements],
  )
  const categoryStats = useMemo(() => getCategoryStats(data), [data])
  const topRotation = useMemo(
    () => getTopRotation(data.products, data.movements, Math.max(analysisPeriod, 7), 6),
    [analysisPeriod, data.movements, data.products],
  )
  const lowRotation = useMemo(
    () => getLowRotation(data.products, data.movements, Math.max(analysisPeriod, 7), 6),
    [analysisPeriod, data.movements, data.products],
  )
  const rotation = useMemo(
    () => getRotationIndex(data.stock, data.movements, Math.max(analysisPeriod, 1)),
    [analysisPeriod, data.movements, data.stock],
  )
  const shrinkage = useMemo(
    () => getShrinkage(data.products, data.movements, Math.max(analysisPeriod, 7)),
    [analysisPeriod, data.movements, data.products],
  )
  const coverage = useMemo(
    () => getDaysOfCoverage(data.stock, data.movements, Math.max(analysisPeriod, 1)),
    [analysisPeriod, data.movements, data.stock],
  )
  const stockMap = useMemo(() => getStockMap(data.stock), [data.stock])

  const exportAnalysis = () => {
    const rows: Array<Array<string | number>> = [
      ['Reporte de inventario', `Periodo: últimos ${analysisPeriod} días`],
      [],
      ['Categoría', 'SKUs', 'Óptimos', '% óptimo', 'Valor a costo'],
      ...categoryStats.map((stat) => [
        getCategoryLabel(data.categories, stat.category.id),
        stat.skuCount,
        stat.optimal,
        Math.round(stat.optimalPercent * 100),
        stat.value,
      ]),
      [],
      ['SKU', 'Producto', 'Unidades vendidas', 'Ingreso estimado'],
      ...topRotation.map((item) => [item.product.sku, item.product.name, item.qty, item.revenue]),
      [],
      ['Valorización a costo', valuation],
      ['Valorización a precio de venta', retailValuation],
      ['Merma estimada', shrinkage],
    ]
    downloadCsv('reporte-inventario.csv', rows)
    pushToast('Reporte de inventario exportado en CSV.')
  }

  return (
    <section aria-label="Análisis del inventario" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-on-surface">Análisis del inventario</h2>
          <p className="text-sm text-on-surface-variant">
            Rotación, valorización y merma calculadas a partir de los movimientos registrados.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FilterChips
            label="Periodo del análisis"
            value={analysisDays}
            onChange={setAnalysisDays}
            options={ANALYSIS_PERIODS}
          />
          <Button variant="secondary" onClick={exportAnalysis}>
            <Download className="h-4 w-4" aria-hidden />
            Exportar análisis
          </Button>
        </div>
      </div>

      <div
        aria-label="Indicadores del reporte"
        role="group"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <KpiCard
          label="Valorización a costo"
          value={formatCurrency(valuation)}
          hint={`${formatNumber(totalUnits)} unidades en existencia`}
          icon={Wallet}
        />
        <KpiCard
          label="Valor a precio de venta"
          value={formatCurrency(retailValuation)}
          hint={`Margen potencial ${formatPercent(
            retailValuation > 0 ? (retailValuation - valuation) / retailValuation : 0,
          )}`}
          icon={TrendingUp}
          iconClassName="text-success"
        />
        <KpiCard
          label="Índice de rotación"
          value={`${formatNumber(rotation)}×`}
          hint={`Anualizado con ventas de ${analysisPeriod} días`}
          icon={RotateCcw}
        />
        <KpiCard
          label="Merma estimada"
          value={formatCurrency(shrinkage)}
          hint={`Ajustes negativos de ${analysisPeriod} días`}
          icon={PackageMinus}
          iconClassName="text-secondary"
          valueClassName="text-secondary"
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <Card className="flex flex-col gap-5 lg:col-span-7">
          <CardHeader
            title="Flujo de unidades"
            description={`Entradas y salidas diarias de los últimos ${analysisPeriod} días`}
            action={
              <div className="flex items-center gap-3 text-xs text-on-surface-variant">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-primary" aria-hidden />
                  Entradas
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-secondary-container" aria-hidden />
                  Salidas
                </span>
              </div>
            }
          />
          <BarChart data={flow} title={`Flujo de unidades de los últimos ${analysisPeriod} días`} />
          <p className="text-xs text-on-surface-variant">
            Cobertura estimada de existencias:{' '}
            {coverage === null ? 'sin ventas en el periodo' : `${formatNumber(coverage)} días`}.
          </p>
        </Card>

        <Card className="flex flex-col gap-4 lg:col-span-5">
          <CardHeader
            title="Valor por categoría"
            description="Distribución a costo de adquisición"
          />
          <div className="flex flex-col gap-3">
            {categoryStats.map((stat) => {
              const share = valuation > 0 ? stat.value / valuation : 0
              return (
                <div key={stat.category.id} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-on-surface">
                      {getCategoryLabel(data.categories, stat.category.id)}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-on-surface-variant">
                      {formatCurrency(stat.value)} · {formatPercent(share)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container-high">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.max(2, Math.round(share * 100))}%` }}
                    />
                  </div>
                  <span className="text-xs text-on-surface-variant">
                    {formatNumber(stat.skuCount)} SKUs · {formatPercent(stat.optimalPercent)} con
                    stock óptimo
                  </span>
                </div>
              )
            })}
          </div>
          <Button variant="secondary" onClick={exportAnalysis} className="w-full">
            <Download className="h-4 w-4" aria-hidden />
            Descargar desglose
          </Button>
        </Card>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <Card className="flex flex-col gap-4">
          <CardHeader
            title="Mayor rotación"
            description={`Productos con más salidas en ${Math.max(analysisPeriod, 7)} días`}
            action={
              <Link to="/movimientos" className={buttonClass('tertiary', 'sm')}>
                Ver movimientos
              </Link>
            }
          />
          <ul className="divide-y divide-outline-variant/40">
            {topRotation.length === 0 ? (
              <li className="py-6 text-center text-sm text-on-surface-variant">
                Sin salidas registradas en el periodo.
              </li>
            ) : (
              topRotation.map((item, index) => (
                <li key={item.product.id} className="flex items-center gap-3 py-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-container font-mono text-xs tabular-nums text-on-surface-variant">
                    {index + 1}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate text-sm font-medium text-on-surface">
                      {item.product.name}
                    </span>
                    <span className="font-mono text-xs text-on-surface-variant">
                      {item.product.sku}
                    </span>
                  </div>
                  <div className="flex shrink-0 flex-col items-end">
                    <span className="font-mono text-sm tabular-nums text-on-surface">
                      {formatQuantity(item.qty, item.product.unit)}
                    </span>
                    <span className="text-xs text-on-surface-variant">
                      {formatCurrency(item.revenue)}
                    </span>
                  </div>
                </li>
              ))
            )}
          </ul>
        </Card>

        <Card className="flex flex-col gap-4">
          <CardHeader
            title="Sin movimiento"
            description="Productos activos sin salidas en el periodo"
            action={<Badge tone="warning">{lowRotation.length} detectados</Badge>}
          />
          <ul className="divide-y divide-outline-variant/40">
            {lowRotation.length === 0 ? (
              <li className="py-6 text-center text-sm text-on-surface-variant">
                Todos los productos registraron salidas.
              </li>
            ) : (
              lowRotation.map((product) => (
                <li key={product.id} className="flex items-center gap-3 py-3">
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <Link
                      to={`/productos/${product.sku}`}
                      className="truncate text-sm font-medium text-on-surface hover:text-primary"
                    >
                      {product.name}
                    </Link>
                    <span className="font-mono text-xs text-on-surface-variant">
                      {product.sku} · {getCategoryLabel(data.categories, product.categoryId)}
                    </span>
                  </div>
                  <span className="shrink-0 font-mono text-xs tabular-nums text-on-surface-variant">
                    {formatQuantity(stockMap.get(product.id) ?? 0, product.unit)}
                  </span>
                </li>
              ))
            )}
          </ul>
        </Card>
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <BarChart3 className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-on-surface">
              Reporte generado con datos locales
            </h3>
            <p className="text-xs text-on-surface-variant">
              Todas las cifras se derivan de los {formatNumber(data.movements.length)} movimientos y{' '}
              {formatNumber(data.products.length)} SKUs del almacén.
            </p>
          </div>
        </div>
        <Link to="/inventario" className={buttonClass('secondary', 'sm')}>
          Revisar inventario
        </Link>
      </Card>
    </section>
  )
}
