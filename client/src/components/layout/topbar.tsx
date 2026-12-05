import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Menu, Plus } from 'lucide-react'
import { formatLongDate } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { SearchInput } from '@/components/ui/search-input'
import { ThemeToggle } from './theme-toggle'
import { PAGE_META } from './nav'

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const meta = PAGE_META[location.pathname] ??
    (location.pathname.startsWith('/productos/') ? PAGE_META['/productos/:sku'] : undefined) ?? {
      title: 'La Tuerca',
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

        <div className="flex flex-1 items-center justify-end gap-2 sm:flex-none">
          <form
            className="hidden sm:block sm:w-56 lg:w-64"
            onSubmit={(event) => {
              event.preventDefault()
              const trimmed = query.trim()
              navigate(trimmed ? `/buscar?q=${encodeURIComponent(trimmed)}` : '/buscar')
            }}
          >
            <SearchInput
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar SKU o producto..."
              aria-label="Buscar SKU o producto"
            />
          </form>
          <ThemeToggle />
          <Button onClick={() => navigate('/movimientos/nuevo')} className="shrink-0">
            <Plus className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">Registrar movimiento</span>
            <span className="sm:hidden">Movimiento</span>
          </Button>
        </div>
      </div>
    </header>
  )
}
