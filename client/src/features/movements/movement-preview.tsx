import { Warehouse } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { StatusBadge } from '@/components/domain/status-badge'
import { isCriticalStock } from '@/domain/selectors'
import { formatQuantity, formatSignedQuantity } from '@/domain/units'
import { cn } from '@/lib/cn'
import type { Product, StockStatus } from '@/domain/types'

interface MovementPreviewProps {
  product: Product | null
  currentTotal: number
  validQuantity: boolean
  delta: number
  projected: number
  statusBefore: StockStatus
  statusAfter: StockStatus
  insufficient: boolean
}

export function MovementPreview({
  product,
  currentTotal,
  validQuantity,
  delta,
  projected,
  statusBefore,
  statusAfter,
  insufficient,
}: MovementPreviewProps) {
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Warehouse className="h-5 w-5 text-primary" aria-hidden />
        <h2 className="text-base font-semibold text-on-surface">Vista previa</h2>
      </div>

      {product ? (
        <>
          <dl className="flex flex-col gap-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-on-surface-variant">Existencia actual</dt>
              <dd className="font-mono tabular-nums">
                {formatQuantity(currentTotal, product.unit)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-on-surface-variant">Mínimo configurado</dt>
              <dd className="font-mono tabular-nums">
                {formatQuantity(product.minStock, product.unit)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-outline-variant/60 pt-3">
              <dt className="font-medium text-on-surface">Movimiento</dt>
              <dd
                className={cn(
                  'font-mono font-semibold tabular-nums',
                  delta > 0 ? 'text-success' : delta < 0 ? 'text-error' : 'text-on-surface-variant',
                )}
              >
                {validQuantity ? formatSignedQuantity(delta, product.unit) : '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="font-medium text-on-surface">Existencia final</dt>
              <dd
                className={cn(
                  'font-mono text-lg font-semibold tabular-nums',
                  projected < 0 ? 'text-error' : 'text-on-surface',
                )}
              >
                {validQuantity ? formatQuantity(projected, product.unit) : '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-on-surface-variant">Estado resultante</dt>
              <dd>
                {validQuantity ? (
                  <StatusBadge
                    status={statusAfter}
                    critical={
                      statusAfter === 'bajo' && isCriticalStock(projected, product.minStock)
                    }
                  />
                ) : (
                  <StatusBadge
                    status={statusBefore}
                    critical={isCriticalStock(currentTotal, product.minStock)}
                  />
                )}
              </dd>
            </div>
          </dl>

          {insufficient ? (
            <p
              role="alert"
              className="rounded-lg bg-error-container px-3 py-2 text-xs text-on-error-container"
            >
              El movimiento dejaría existencias negativas. Reduce la cantidad o registra un ingreso.
            </p>
          ) : null}
        </>
      ) : (
        <p className="rounded-lg border border-dashed border-outline-variant px-4 py-8 text-center text-sm text-on-surface-variant">
          Selecciona un producto para ver el impacto en existencias.
        </p>
      )}

      <p className="text-xs text-on-surface-variant">
        Las cantidades son siempre positivas. Las salidas y ajustes negativos nunca pueden dejar
        existencias por debajo de cero.
      </p>
    </Card>
  )
}
