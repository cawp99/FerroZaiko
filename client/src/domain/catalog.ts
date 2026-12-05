import type { Category, MovementType, StockStatus, Unit } from './types'

/** Nombres de respaldo para los datos de demostración. La UI debe preferir `data.categories`. */
export const CATEGORY_LABELS: Record<string, string> = {
  tornilleria: 'Tornillería',
  plomeria: 'Plomería',
  pinturas: 'Pinturas',
  herramientas: 'Herramientas',
  construccion: 'Construcción',
}

export function getCategoryLabel(categories: Category[], categoryId: string): string {
  return (
    categories.find((category) => category.id === categoryId)?.name ??
    CATEGORY_LABELS[categoryId] ??
    categoryId
  )
}

export function getCategoryMap(categories: Category[]): Map<string, string> {
  return new Map(categories.map((category) => [category.id, category.name]))
}

export const STATUS_META: Record<
  StockStatus,
  { label: string; tone: 'success' | 'warning' | 'error'; description: string }
> = {
  sin_stock: {
    label: 'Sin stock',
    tone: 'error',
    description: 'No hay existencias disponibles',
  },
  bajo: {
    label: 'Stock bajo',
    tone: 'warning',
    description: 'Existencias en o por debajo del mínimo',
  },
  normal: {
    label: 'Normal',
    tone: 'success',
    description: 'Existencias por encima del mínimo',
  },
}

export const MOVEMENT_META: Record<
  MovementType,
  { label: string; tone: 'success' | 'warning' | 'error'; sign: string; description: string }
> = {
  ingreso: {
    label: 'Ingreso',
    tone: 'success',
    sign: '+',
    description: 'Suma existencias',
  },
  salida: {
    label: 'Salida',
    tone: 'warning',
    sign: '−',
    description: 'Resta existencias',
  },
  ajuste_positivo: {
    label: 'Ajuste +',
    tone: 'warning',
    sign: '+',
    description: 'Corrige el conteo hacia arriba',
  },
  ajuste_negativo: {
    label: 'Ajuste −',
    tone: 'error',
    sign: '−',
    description: 'Corrige el conteo hacia abajo',
  },
}

export const MOVEMENT_REASONS: Record<MovementType, string[]> = {
  ingreso: [
    'Compra a proveedor',
    'Devolución de cliente',
    'Reposición de bodega',
    'Ajuste de compra',
  ],
  salida: ['Venta mostrador', 'Consumo interno', 'Salida por garantía', 'Traslado a otra sucursal'],
  ajuste_positivo: ['Conteo físico', 'Corrección de captura', 'Devolución a inventario'],
  ajuste_negativo: ['Conteo físico', 'Merma', 'Producto dañado', 'Error de captura'],
}

export const UNIT_OPTIONS: { value: Unit; label: string }[] = [
  { value: 'pieza', label: 'Pieza' },
  { value: 'caja', label: 'Caja' },
  { value: 'bulto', label: 'Bulto' },
  { value: 'tramo', label: 'Tramo' },
  { value: 'cubeta', label: 'Cubeta' },
  { value: 'metro', label: 'Metro' },
]

export const STATUS_ORDER: Record<StockStatus, number> = {
  sin_stock: 0,
  bajo: 1,
  normal: 2,
}
