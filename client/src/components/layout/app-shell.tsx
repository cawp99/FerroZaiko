import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ToastViewport } from '@/components/ui/toast'
import { useInventoryStore } from '@/store/useInventoryStore'
import { useThemeStore } from '@/store/useThemeStore'
import { MobileSidebar, Sidebar } from './sidebar'
import { Topbar } from './topbar'

export function AppShell() {
  const initialize = useInventoryStore((state) => state.initialize)
  const initializeTheme = useThemeStore((state) => state.initialize)
  const status = useInventoryStore((state) => state.status)
  const error = useInventoryStore((state) => state.error)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    initializeTheme()
    initialize()
  }, [initializeTheme, initialize])

  useEffect(() => {
    if (!mobileOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false)
    }
    document.addEventListener('keydown', handleKeyDown)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
    }
  }, [mobileOpen])

  if (status === 'idle' || status === 'loading') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-surface-low px-4 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden />
        <p className="text-sm text-on-surface-variant">Cargando datos…</p>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-surface-low px-4 text-center">
        <AlertTriangle className="h-8 w-8 text-error" aria-hidden />
        <div className="flex max-w-md flex-col gap-1">
          <h1 className="text-lg font-semibold text-on-surface">
            No se pudieron cargar los datos
          </h1>
          <p className="text-sm text-on-surface-variant">{error ?? 'Intenta de nuevo.'}</p>
        </div>
        <Button onClick={() => void initialize()}>Reintentar</Button>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-surface-low text-on-surface">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[110] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:text-on-primary"
      >
        Saltar al contenido
      </a>
      <div className="flex min-h-screen">
        <Sidebar />
        <MobileSidebar open={mobileOpen} onClose={() => setMobileOpen(false)} />
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar onMenu={() => setMobileOpen(true)} />
          <main
            id="contenido"
            className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 lg:px-8 lg:py-8"
          >
            <Outlet />
          </main>
        </div>
      </div>
      <ToastViewport />
    </div>
  )
}
