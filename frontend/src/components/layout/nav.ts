import {
  ArrowLeftRight,
  BarChart3,
  LayoutDashboard,
  Package,
  Search,
  Tags,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
  badge?: boolean
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/buscar', label: 'Buscar', icon: Search },
  { to: '/inventario', label: 'Inventario', icon: Package, badge: true },
  { to: '/movimientos', label: 'Movimientos', icon: ArrowLeftRight },
  { to: '/productos', label: 'Productos', icon: Tags },
  { to: '/reportes', label: 'Reportes', icon: BarChart3 },
]

export const PAGE_META: Record<string, { title: string; subtitle: string }> = {
  '/': { title: 'Dashboard', subtitle: 'Resumen operativo de sucursal' },
  '/buscar': { title: 'Buscar', subtitle: 'Consulta rápida por código o nombre' },
  '/inventario': { title: 'Inventario', subtitle: 'Control de existencias y stock mínimo' },
  '/movimientos': { title: 'Movimientos', subtitle: 'Entradas, salidas y ajustes de almacén' },
  '/movimientos/nuevo': {
    title: 'Registrar movimiento',
    subtitle: 'Actualiza existencias en tiempo real',
  },
  '/productos': { title: 'Productos', subtitle: 'Catálogo, costos y proveedores' },
  '/productos/:sku': { title: 'Producto', subtitle: 'Ficha, existencias y kardex' },
  '/reportes': { title: 'Reportes', subtitle: 'Rotación, valorización y merma' },
  '/styleguide': { title: 'Style guide', subtitle: 'Componentes y estados del sistema de diseño' },
}
