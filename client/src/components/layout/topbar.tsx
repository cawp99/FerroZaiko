import { useLocation } from 'react-router-dom'
import { Menu } from 'lucide-react'
import { formatLongDate } from '@/lib/format'
import { ThemeToggle } from './theme-toggle'
import { PAGE_META } from './nav'

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const location = useLocation()
  const meta = PAGE_META[location.pathname] ??
    (location.pathname.startsWith('/productos/') ? PAGE_META['/productos/:sku'] : undefined) ?? {
      title: 'FerroZaiko',
      subtitle: 'Sistema de inventario',
    }

  return (
    <header className="sticky top-0 z-30 border-b border-outline-variant/60 bg-surface-lowest/95 backdrop-blur">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 lg:px-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onMenu}
            aria-label="Abrir menú"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-outline-variant text-on-surface-variant hover:bg-surface-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden />
          </button>
          <div className="flex flex-col">
            <h1 className="font-display text-xl font-semibold text-on-surface lg:text-2xl">
              {meta.title}
            </h1>
            <p className="text-xs text-on-surface-variant">
              {formatLongDate()} · {meta.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}
