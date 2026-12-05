import { BrowserRouter, Navigate, Route, Routes, Link } from 'react-router-dom'
import { AppShell } from '@/components/layout/app-shell'
import { buttonClass } from '@/components/ui/button-styles'
import { EmptyState } from '@/components/ui/empty-state'
import { DashboardPage } from '@/pages/dashboard'
import { InventoryPage } from '@/pages/inventory'
import { MovementsPage } from '@/pages/movements'
import { NewMovementPage } from '@/pages/new-movement'
import { ProductsPage } from '@/pages/products'
import { ProductDetailPage } from '@/pages/product-detail'
import { ReportsPage } from '@/pages/reports'
import { SearchPage } from '@/pages/search'
import { StyleguidePage } from '@/pages/styleguide'
import { PackageSearch } from 'lucide-react'

function NotFoundPage() {
  return (
    <div className="rounded-xl bg-surface-lowest p-6">
      <EmptyState
        icon={PackageSearch}
        title="Página no encontrada"
        description="La ruta que buscas no existe o fue movida."
        action={
          <Link to="/" className={buttonClass('primary', 'md')}>
            Ir al dashboard
          </Link>
        }
      />
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="buscar" element={<SearchPage />} />
          <Route path="inventario" element={<InventoryPage />} />
          <Route path="movimientos" element={<MovementsPage />} />
          <Route path="movimientos/nuevo" element={<NewMovementPage />} />
          <Route path="productos" element={<ProductsPage />} />
          <Route path="productos/:sku" element={<ProductDetailPage />} />
          <Route path="reportes" element={<ReportsPage />} />
          {import.meta.env.DEV ? <Route path="styleguide" element={<StyleguidePage />} /> : null}
          <Route path="dashboard" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
