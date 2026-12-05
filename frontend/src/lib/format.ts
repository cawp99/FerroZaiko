const currency = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const number = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 })

const percent = new Intl.NumberFormat('es-MX', {
  style: 'percent',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

const dateShort = new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: 'short' })
const dateWithYear = new Intl.DateTimeFormat('es-MX', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})
const dateLong = new Intl.DateTimeFormat('es-MX', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})
const timeShort = new Intl.DateTimeFormat('es-MX', { hour: '2-digit', minute: '2-digit' })

export function formatCurrency(value: number): string {
  return currency.format(Number.isFinite(value) ? value : 0)
}

export function formatNumber(value: number): string {
  return number.format(Number.isFinite(value) ? value : 0)
}

export function formatPercent(value: number): string {
  return percent.format(Number.isFinite(value) ? value : 0)
}

export function formatLongDate(value: string | Date = new Date()): string {
  const date = typeof value === 'string' ? new Date(value) : value
  const text = dateLong.format(date)
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Fecha con año. Las cadenas `YYYY-MM-DD` se interpretan como fecha local, sin UTC. */
export function formatDate(value: string | Date = new Date()): string {
  if (typeof value !== 'string') return dateWithYear.format(value)
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (dateOnly) {
    const [, year, month, day] = dateOnly
    return dateWithYear.format(new Date(Number(year), Number(month) - 1, Number(day), 12))
  }
  return dateWithYear.format(new Date(value))
}

export function formatTime(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value
  return timeShort.format(date)
}

export function formatDateTime(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value
  return `${dateShort.format(date)}, ${timeShort.format(date)}`
}

export function isToday(value: string | Date, now = new Date()): boolean {
  const date = typeof value === 'string' ? new Date(value) : value
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  )
}

export function formatRelativeDay(value: string | Date, now = new Date()): string {
  const date = typeof value === 'string' ? new Date(value) : value
  if (isToday(date, now)) return `Hoy, ${formatTime(date)}`
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (isToday(date, yesterday)) return `Ayer, ${formatTime(date)}`
  return formatDateTime(date)
}
