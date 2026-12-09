/// <reference types="node" />
import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'

/** Fecha local YYYY-MM-DD para los filtros basados en la fecha de negocio. */
function localDateKey(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

test('flujo de aceptación: entrada de 10 piezas de FER-1042', async ({ page }) => {
  await page.goto('/movimientos/nuevo?producto=FER-1042&tipo=ingreso')

  await expect(page.getByRole('heading', { name: 'Datos del movimiento' })).toBeVisible()
  await expect(page.getByText('Taladro Percutor 1/2" 650W')).toBeVisible()
  await expect(page.getByText('Stock bajo').first()).toBeVisible()

  await page.getByLabel('Cantidad').fill('10')
  await page.getByLabel('Referencia').fill('4412')
  await expect(page.getByText('12 piezas').first()).toBeVisible()
  await expect(page.getByText('Normal').last()).toBeVisible()

  await page.getByRole('button', { name: 'Guardar movimiento' }).click()

  await expect(page).toHaveURL(/\/productos\/FER-1042$/)
  await expect(page.getByRole('heading', { name: 'Taladro Percutor 1/2" 650W' })).toBeVisible()
  await expect(page.getByText('12 piezas').first()).toBeVisible()
  await expect(page.getByText('Normal').first()).toBeVisible()

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Sin stock', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Stock bajo', exact: true })).toBeVisible()
  await expect(page.getByText('6 artículos')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Ver 6 alertas de stock' })).toBeVisible()

  await page.goto('/movimientos')
  await expect(page.getByRole('heading', { name: 'Historial de movimientos' })).toBeVisible()
  await expect(page.getByRole('cell', { name: '4412' })).toBeVisible()
})

test('navegación principal y accesibilidad del dashboard', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Existencias por categoría' })).toBeVisible()

  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])

  await page.getByRole('link', { name: 'Inventario' }).click()
  await expect(page.getByRole('heading', { name: 'Inventario' })).toBeVisible()

  await page.getByRole('link', { name: 'Reportes' }).click()
  await expect(page.getByRole('heading', { name: 'Reportes' })).toBeVisible()

  await page.getByRole('link', { name: 'Productos' }).click()
  await expect(page.locator('h1', { hasText: 'Productos' })).toBeVisible()

  await page.goto('/styleguide')
  await expect(page.getByRole('heading', { name: 'Sistema de diseño' })).toBeVisible()
})

test('dashboard: contadores del MVP, actualización y acceso a alertas', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'Total de productos' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Total de movimientos' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Sin stock', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Stock bajo', exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Actualizar dashboard' }).click()
  await expect(page.getByText('Dashboard actualizado.')).toBeVisible()

  await page.getByRole('link', { name: 'Ver 7 alertas de stock' }).click()
  await expect(page).toHaveURL(/\/inventario\?estado=alertas$/)
  await expect(page.getByRole('button', { name: /Solo alertas/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByText('7 resultados')).toBeVisible()
})

test('inventario: filtro Solo alertas y exportación CSV con BOM', async ({ page }) => {
  await page.goto('/inventario')

  await page.getByRole('button', { name: /Solo alertas/ }).click()
  await expect(page.getByRole('button', { name: /Solo alertas/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByText('7 resultados')).toBeVisible()
  await expect(
    page
      .getByRole('group', { name: 'Filtrar por categoría' })
      .getByRole('button', { name: /^Todas/ }),
  ).toContainText('(7)')

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar CSV' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('inventario.csv')

  const path = await download.path()
  const content = await readFile(path!, 'utf8')
  expect(content.charCodeAt(0)).toBe(0xfeff)
  const lines = content
    .replace(/^\uFEFF/, '')
    .trim()
    .split('\r\n')
  expect(lines).toHaveLength(8)
  expect(lines[0]).toContain('"SKU"')
  expect(lines[0]).toContain('"Existencias"')
})

test('inventario: el botón Actualizar stock recarga el snapshot', async ({ page }) => {
  await page.goto('/inventario')

  const refresh = page.getByRole('button', { name: 'Actualizar stock', exact: true })
  await expect(refresh).toBeVisible()
  await refresh.click()
  await expect(page.getByText('Inventario actualizado.')).toBeVisible()
})

test('productos: crea una categoría nueva desde el formulario', async ({ page }) => {
  await page.goto('/productos')
  await page.getByRole('button', { name: 'Nuevo producto' }).click()

  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Nueva categoría' }).click()
  await dialog.getByLabel('Nombre de la nueva categoría').fill('Jardinería')
  await dialog.getByRole('button', { name: 'Crear', exact: true }).click()

  await expect(page.getByText('Categoría creada.')).toBeVisible()
  await expect(dialog.locator('#categoryId option:checked')).toHaveText('Jardinería')

  await dialog.getByLabel('SKU / Código').fill('JAR-001')
  await dialog.getByLabel('Nombre').fill('Maceta de prueba')
  await dialog.getByRole('button', { name: 'Crear producto' }).click()

  await expect(page.getByText('Producto creado.')).toBeVisible()
  await page.getByLabel('Buscar productos').fill('JAR-001')
  await expect(page.getByRole('link', { name: 'Maceta de prueba', exact: true })).toBeVisible()
})

test('productos: búsqueda por SKU, coincidencias y estado vacío', async ({ page }) => {
  await page.goto('/productos')

  await expect(page.getByRole('heading', { name: 'Catálogo de productos' })).toBeVisible()
  await expect(page.locator('header').getByRole('searchbox')).toHaveCount(0)
  await expect(
    page.locator('header').getByRole('button', { name: 'Registrar movimiento' }),
  ).toHaveCount(0)

  const categoryGroup = page.getByRole('group', { name: 'Filtrar por categoría' })
  const stateGroup = page.getByRole('group', { name: 'Filtrar por estado del catálogo' })
  const totalText = await categoryGroup.getByRole('button', { name: /^Todas/ }).textContent()
  const total = totalText?.match(/\((\d+)\)/)?.[1]
  expect(total).toBeTruthy()
  await expect(stateGroup.getByRole('button', { name: /^Activos/ })).toContainText(`(${total})`)

  const input = page.getByLabel('Buscar productos')
  await input.fill('FER-1042')
  await expect(page.getByRole('link', { name: 'Taladro Percutor 1/2" 650W' }).first()).toBeVisible()

  await input.fill('NO-EXISTE')
  await expect(
    page.getByRole('heading', { name: 'No hay productos con esos filtros' }),
  ).toBeVisible()
})

test('productos: limita código de barras y elimina un producto', async ({ page }) => {
  page.on('dialog', (dialog) => void dialog.accept())
  await page.goto('/productos')
  await page.getByRole('button', { name: 'Nuevo producto' }).click()

  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('SKU / Código').fill('DEL-001')
  await dialog.getByLabel('Nombre').fill('Producto para eliminar')

  const barcode = dialog.getByLabel('Código de barras')
  await barcode.fill('abc-12.3')
  await expect(barcode).toHaveValue('123')

  await dialog.getByRole('button', { name: 'Crear producto' }).click()
  await expect(page.getByText('Producto creado.')).toBeVisible()

  await page.getByLabel('Buscar productos').fill('DEL-001')
  const row = page.getByRole('row', { name: /Producto para eliminar/ })
  await row.getByRole('button', { name: 'Eliminar Producto para eliminar' }).click()

  await expect(page.getByText('Producto eliminado del catálogo.')).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Producto para eliminar', exact: true }),
  ).toHaveCount(0)
})

test('movimientos: conserva el acceso para registrar movimiento', async ({ page }) => {
  await page.goto('/movimientos')

  await expect(page.getByRole('heading', { name: 'Historial de movimientos' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Registrar movimiento' }).first()).toBeVisible()

  const periodGroup = page.getByRole('group', { name: 'Filtrar por periodo' })
  const typeGroup = page.getByRole('group', { name: 'Filtrar por tipo de movimiento' })
  const todayChip = periodGroup.getByRole('button', { name: /^Hoy/ })
  await todayChip.click()
  const count = (await todayChip.textContent())?.match(/\((\d+)\)/)?.[1]
  expect(count).toBeTruthy()
  await expect(typeGroup.getByRole('button', { name: /^Todos/ })).toContainText(`(${count})`)
  await expect(page.getByText(`${count} registros`)).toBeVisible()

  await page.goto('/movimientos/nuevo')
  const reference = page.getByLabel('Referencia')
  await reference.fill('Factura #12')
  await expect(reference).toHaveValue('12')
})

test('reportes: historial por fecha, filtros, paginación, detalle y CSV', async ({ page }) => {
  await page.goto('/reportes')
  await expect(page.getByRole('heading', { name: 'Historial de movimientos' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Análisis del inventario' })).toBeVisible()

  const fromInput = page.getByLabel('Desde')
  await fromInput.fill(localDateKey())
  await expect(page.getByText('84 registros')).toBeVisible()

  const typeFilters = page.getByRole('group', { name: 'Filtrar por tipo de movimiento' })
  await typeFilters.getByRole('button', { name: /^Salidas/ }).click()
  await expect(page.getByText('64 registros')).toBeVisible()
  await typeFilters.getByRole('button', { name: /^Ingresos/ }).click()
  await expect(page.getByText('18 registros')).toBeVisible()

  await page.getByLabel('Filtrar por producto').fill('FER-1042')
  await typeFilters.getByRole('button', { name: /^Salidas/ }).click()
  await expect(page.getByText('1 registros')).toBeVisible()
  await expect(page.getByRole('cell', { name: 'FER-1042' })).toBeVisible()

  // Rango rápido de 7 días para localizar el movimiento semilla con observación larga.
  await page.getByLabel('Filtrar por producto').fill('TOR-0891')
  await page
    .getByRole('group', { name: 'Rangos rápidos' })
    .getByRole('button', { name: 'Últimos 7 días' })
    .click()
  await typeFilters.getByRole('button', { name: /^Ingresos/ }).click()
  await expect(page.getByText('1 registros')).toBeVisible()
  await expect(
    page
      .getByRole('group', { name: 'Rangos rápidos' })
      .getByRole('button', { name: /^Últimos 7 días/ }),
  ).toContainText('(1)')
  await page
    .getByRole('button', { name: /Ver detalle del movimiento/ })
    .first()
    .click()
  await expect(page.getByRole('heading', { name: /Movimiento MOV-/ })).toBeVisible()
  await expect(
    page
      .getByRole('dialog')
      .getByText('El proveedor confirmó la entrega completa en el andén principal.'),
  ).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Cerrar' }).last().click()

  // Paginación con el historial completo de la semana.
  await page.getByLabel('Filtrar por producto').fill('')
  await typeFilters.getByRole('button', { name: /^Todos/ }).click()
  await expect(page.getByText('Mostrando 1–12 de')).toBeVisible()
  await page.getByRole('button', { name: 'Página siguiente' }).click()
  await expect(page.getByText('Mostrando 13–24 de')).toBeVisible()

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar historial' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('reporte-movimientos.csv')

  await page.getByLabel('Filtrar por producto').fill('NO-EXISTE')
  await expect(
    page.getByRole('heading', { name: 'No hay movimientos con estos filtros' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Limpiar filtros' }).click()
  await expect(page.getByText('Mostrando 1–12 de')).toBeVisible()
})
