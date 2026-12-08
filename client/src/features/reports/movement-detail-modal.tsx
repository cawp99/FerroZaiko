import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { buttonClass } from '@/components/ui/button-styles'
import { Modal } from '@/components/ui/modal'
import { MovementBadge } from '@/components/domain/movement-badge'
import { MOVEMENT_META } from '@/domain/catalog'
import { parseMovementDate, signedQuantity } from '@/domain/movements'
import { formatSignedQuantity } from '@/domain/units'
import { formatCurrency, formatDate, formatDateTime } from '@/lib/format'
import type { Movement, Product } from '@/domain/types'

interface MovementDetailModalProps {
  movement: Movement | null
  product: Product | undefined
  userName: string
  warehouseName: string
  onClose: () => void
}

export function MovementDetailModal({
  movement,
  product,
  userName,
  warehouseName,
  onClose,
}: MovementDetailModalProps) {
  return (
    <Modal
      open={Boolean(movement)}
      onClose={onClose}
      title={movement ? `Movimiento ${movement.folio}` : 'Detalle del movimiento'}
      description={
        movement
          ? `${MOVEMENT_META[movement.type].label} · ${formatDate(
              parseMovementDate(movement.movementDate),
            )}`
          : undefined
      }
      footer={
        <>
          {product ? (
            <Link to={`/productos/${product.sku}`} className={buttonClass('secondary', 'sm')}>
              Ver producto
            </Link>
          ) : null}
          <Button onClick={onClose}>Cerrar</Button>
        </>
      }
    >
      {movement ? (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-2">
            <MovementBadge type={movement.type} />
            <span className="font-mono text-xs tabular-nums text-on-surface-variant">
              {product?.sku ?? '—'}
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <h3 className="font-display text-xl font-bold text-on-surface">
              {product?.name ?? 'Producto eliminado'}
            </h3>
            <p className="text-sm text-on-surface-variant">
              {formatSignedQuantity(signedQuantity(movement), product?.unit ?? 'pieza')}
            </p>
          </div>

          <dl className="grid grid-cols-1 gap-4 rounded-lg bg-surface-low p-4 sm:grid-cols-2">
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-on-surface-variant">Cantidad</dt>
              <dd
                className={
                  signedQuantity(movement) > 0
                    ? 'font-mono text-sm tabular-nums text-success'
                    : 'font-mono text-sm tabular-nums text-error'
                }
              >
                {formatSignedQuantity(signedQuantity(movement), product?.unit ?? 'pieza')}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-on-surface-variant">Referencia</dt>
              <dd className="break-words text-sm text-on-surface">
                {movement.referenceType ?? '—'}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-on-surface-variant">Costo unitario</dt>
              <dd className="font-mono text-sm tabular-nums text-on-surface">
                {movement.unitCost === undefined ? '—' : formatCurrency(movement.unitCost)}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-on-surface-variant">Responsable</dt>
              <dd className="text-sm text-on-surface">{userName}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-on-surface-variant">Almacén</dt>
              <dd className="text-sm text-on-surface">{warehouseName}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-on-surface-variant">Fecha del movimiento</dt>
              <dd className="text-sm text-on-surface">
                {formatDate(parseMovementDate(movement.movementDate))}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-on-surface-variant">Registrado</dt>
              <dd className="text-sm text-on-surface">{formatDateTime(movement.createdAt)}</dd>
            </div>
          </dl>

          <div className="flex flex-col gap-1.5">
            <h4 className="text-sm font-semibold text-on-surface">Observaciones</h4>
            <p className="whitespace-pre-wrap break-words rounded-lg bg-surface-low p-4 text-sm text-on-surface-variant">
              {movement.observations ?? 'Sin observaciones registradas.'}
            </p>
          </div>
        </div>
      ) : null}
    </Modal>
  )
}
