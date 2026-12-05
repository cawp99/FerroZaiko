import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { ToastViewport } from '@/components/ui/toast'
import { useInventoryStore } from '@/store/useInventoryStore'
import { useThemeStore } from '@/store/useThemeStore'
import { MobileSidebar, Sidebar } from './sidebar'
import { Topbar } from './topbar'

export function AppShell() {
  const initialize = useInventoryStore((state) => state.initialize)
  const initializeTheme = useThemeStore((state) => state.initialize)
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
