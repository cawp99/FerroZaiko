import type { Movement, MovementType } from './types'

export function movementSign(type: MovementType): 1 | -1 {
  return type === 'salida' || type === 'ajuste_negativo' ? -1 : 1
}

export function movementDelta(type: MovementType, quantity: number): number {
  return Math.abs(quantity) * movementSign(type)
}

export function signedQuantity(movement: Pick<Movement, 'type' | 'quantity'>): number {
  return movementDelta(movement.type, movement.quantity)
}

export function isIncoming(type: MovementType): boolean {
  return type === 'ingreso' || type === 'ajuste_positivo'
}

export function isOutgoing(type: MovementType): boolean {
  return type === 'salida'
}

export function isAdjustment(type: MovementType): boolean {
  return type === 'ajuste_positivo' || type === 'ajuste_negativo'
}

/** Fecha local en formato YYYY-MM-DD, sin conversiones UTC. */
export function localDateKey(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Convierte una fecha de negocio YYYY-MM-DD a Date local a mediodía (seguro para mostrar). */
export function parseMovementDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  if (!year || !month || !day) return new Date(value)
  return new Date(year, month - 1, day, 12, 0, 0, 0)
}
