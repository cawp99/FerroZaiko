import type { Unit } from './types'

const UNIT_FORMS: Record<Unit, { singular: string; plural: string }> = {
  pieza: { singular: 'pieza', plural: 'piezas' },
  caja: { singular: 'caja', plural: 'cajas' },
  bulto: { singular: 'bulto', plural: 'bultos' },
  tramo: { singular: 'tramo', plural: 'tramos' },
  cubeta: { singular: 'cubeta', plural: 'cubetas' },
  metro: { singular: 'metro', plural: 'metros' },
}

export function unitLabel(unit: Unit, qty = 1): string {
  const forms = UNIT_FORMS[unit]
  return Math.abs(qty) === 1 ? forms.singular : forms.plural
}

export function formatQuantity(qty: number, unit: Unit): string {
  const formatted = new Intl.NumberFormat('es-MX', {
    maximumFractionDigits: 2,
  }).format(Math.abs(qty))
  return `${formatted} ${unitLabel(unit, qty)}`
}

export function formatSignedQuantity(qty: number, unit: Unit): string {
  const sign = qty > 0 ? '+' : qty < 0 ? '−' : ''
  return `${sign}${formatQuantity(qty, unit)}`
}
