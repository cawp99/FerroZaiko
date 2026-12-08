import { useMemo } from 'react'
import { NavLink } from 'react-router-dom'
import { RotateCcw, Wrench, X } from 'lucide-react'
import { getAlerts } from '@/domain/selectors'
import { useInventoryStore } from '@/store/useInventoryStore'
import { useToastStore } from '@/store/useToastStore'
import { isSupabaseDataSource } from '@/lib/supabase'
import { cn } from '@/lib/cn'
import { NAV_ITEMS } from './nav'

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const data = useInventoryStore((state) => state.data)
  const resetDemo = useInventoryStore((state) => state.resetDemo)
  const pushToast = useToastStore((state) => state.push)
  const alertCount = useMemo(
    () => getAlerts(data.products, data.stock).length,
    [data.products, data.stock],
  )
  const user = data.users[0]
  const warehouseName =
    data.warehouses.find((warehouse) => warehouse.isDefault)?.name ??
    data.warehouses[0]?.name ??
    'Almacén principal'

  const handleReset = async () => {
    if (
      !window.confirm('¿Restablecer los datos de demostración? Se perderán los cambios locales.')
    ) {
      return
    }
    await resetDemo()
    pushToast('Datos de demostración restablecidos.', 'info')
  }

  return (
    <div className="flex h-full flex-col justify-between gap-6 bg-surface-lowest p-5">
      <div className="flex flex-col gap-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-on-primary">
            <Wrench className="h-5 w-5" aria-hidden />
          </div>
          <div className="flex flex-col">
            <span className="font-display text-lg font-semibold text-on-surface">FerroZaiko</span>
            <span className="text-xs text-on-surface-variant">{warehouseName}</span>
          </div>
        </div>

        <nav aria-label="Navegación principal" className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                    isActive
                      ? 'bg-primary-soft text-primary'
                      : 'text-on-surface-variant hover:bg-surface-low hover:text-on-surface',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="flex items-center gap-3">
                      <Icon
                        className="h-5 w-5"
                        aria-hidden
                        fill={isActive ? 'currentColor' : 'none'}
                      />
                      <span>{item.label}</span>
                    </span>
                    {item.badge && alertCount > 0 ? (
                      <span
                        aria-label={`${alertCount} alertas de stock bajo`}
                        className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-secondary-container px-1.5 font-mono text-xs tabular-nums text-on-secondary-container"
                      >
                        {alertCount}
                      </span>
                    ) : null}
                  </>
                )}
              </NavLink>
            )
          })}
        </nav>
      </div>

      <div className="flex flex-col gap-3 border-t border-outline-variant/60 pt-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-container text-sm font-semibold text-on-surface">
            {user?.initials ?? 'CM'}
          </div>
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm text-on-surface">
              {user?.name ?? 'Carlos Mendoza'}
            </span>
            <span className="truncate text-xs text-on-surface-variant">Encargado de almacén</span>
          </div>
        </div>
        <button
          type="button"
          onClick={handleReset}
          hidden={isSupabaseDataSource}
          className="inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-on-surface-variant transition-colors hover:bg-surface-low hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden />
          Restablecer datos demo
        </button>
      </div>
    </div>
  )
}

export function Sidebar() {
  return (
    <aside className="hidden w-60 shrink-0 border-r border-outline-variant/60 lg:sticky lg:top-0 lg:flex lg:h-screen">
      <SidebarContent />
    </aside>
  )
}

export function MobileSidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <button
        type="button"
        aria-label="Cerrar menú"
        className="absolute inset-0 bg-black/50 animate-overlay-in"
        onClick={onClose}
      />
      <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-surface-lowest shadow-2xl animate-drawer-in">
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar menú"
          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
        <SidebarContent onNavigate={onClose} />
      </aside>
    </div>
  )
}
