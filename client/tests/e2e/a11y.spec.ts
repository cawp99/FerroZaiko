import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const ROUTES = [
  { path: '/', heading: 'Dashboard' },
  { path: '/buscar', heading: 'Buscar producto' },
  { path: '/inventario', heading: 'Inventario' },
  { path: '/movimientos', heading: 'Historial de movimientos' },
  { path: '/movimientos/nuevo?producto=FER-1042&tipo=ingreso', heading: 'Datos del movimiento' },
  { path: '/productos', heading: 'Catálogo de productos' },
  { path: '/productos/FER-1042', heading: 'Taladro Percutor 1/2" 650W' },
  { path: '/reportes', heading: 'Reporte operativo' },
  { path: '/styleguide', heading: 'Sistema de diseño' },
]

for (const route of ROUTES) {
  test(`accesibilidad sin violaciones: ${route.path}`, async ({ page }) => {
    await page.goto(route.path)
    await expect(page.getByRole('heading', { name: route.heading }).first()).toBeVisible()
    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations).toEqual([])
  })
}
