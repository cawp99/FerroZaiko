# Ferretería La Tuerca — Inventario

Aplicación local de inventario para una ferretería de sucursal única. Reconstruye en
React + Vite + TypeScript los seis mockups de Stitch, con datos de demostración
persistidos en `localStorage` y todas las cifras derivadas de los movimientos.

## Requisitos

- Node.js 20 o superior (probado con Node 26).
- npm 10 o superior.

## Puesta en marcha

```bash
npm install
npm run dev
```

Abre la URL que imprime Vite (por defecto `http://localhost:5173`).

## Scripts

| Script              | Descripción                                                            |
| ------------------- | ---------------------------------------------------------------------- |
| `npm run dev`       | Servidor de desarrollo con HMR.                                        |
| `npm run build`     | Typecheck y build de producción en `dist/`.                            |
| `npm run preview`   | Sirve el build de producción.                                          |
| `npm run typecheck` | Verifica TypeScript sin emitir.                                        |
| `npm run lint`      | Ejecuta Oxlint.                                                        |
| `npm run test`      | Tests unitarios con Vitest.                                            |
| `npm run test:e2e`  | Tests E2E con Playwright (requiere `npx playwright install chromium`). |
| `npm run format`    | Formatea con Prettier.                                                 |

## Rutas

- `/` — Dashboard: total de productos y movimientos, sin stock, stock bajo, alertas y actualización manual.
- `/buscar` — Búsqueda por SKU, código de barras o nombre con tarjeta de detalle y accesos rápidos.
- `/inventario` — Existencias con filtros por categoría/estado, “Solo alertas”, exportación CSV y drawer con kardex.
- `/movimientos` — Historial filtrable con exportación CSV.
- `/movimientos/nuevo` — Alta de entradas, salidas y ajustes con vista previa del stock.
- `/productos` — Catálogo, alta/edición dinámica por unidad y activación/desactivación.
- `/productos/:sku` — Ficha completa, existencias por almacén y kardex.
- `/reportes` — Valorización, rotación, merma, flujo diario y exportación.
- `/styleguide` — Tokens y componentes del sistema de diseño.

## Modelo de datos

- 1,248 SKUs en cinco categorías: Tornillería (486), Plomería (318), Pinturas (302),
  Herramientas (100) y Construcción (42). Las categorías se leen de `data.categories`.
- Unidad por producto: pieza, caja, bulto, tramo, cubeta o metro.
- Un solo almacén por defecto; el stock se centraliza y no se muestra selector de
  ubicación.
- Semáforo de existencias con tres estados:
  - **Sin stock:** 0 unidades o menos.
  - **Bajo:** más de 0 y hasta el mínimo. “Crítico” es solo un matiz visual cuando
    está en la mitad o menos del mínimo.
  - **Normal:** por encima del mínimo.
- Los movimientos tienen cantidad siempre positiva y cuatro tipos: `ingreso`,
  `salida`, `ajuste_positivo` y `ajuste_negativo`. Nunca permiten existencias
  negativas.
- El seed genera exactamente 7 alertas (1 sin stock y 6 bajas), 18 ingresos,
  64 salidas y 2 ajustes del día, y una valorización de inventario de $482,950.
- El contrato completo para conectar Supabase está en `docs/data-contract.md`.

## Persistencia

Los datos viven en `localStorage` bajo la clave `ferreteria.v1`, detrás de la
interfaz asíncrona `InventoryRepository` (`src/data/repository.ts`). El adaptador
local (`src/data/localRepository.ts`) es temporal: cuando exista el backend, se
sustituirá por un adaptador de Supabase que respete el mismo contrato. El botón
**Restablecer datos demo** del sidebar vuelve a sembrar la información inicial. El
tema claro/oscuro se guarda en `ferreteria.theme`.

> El inicio de sesión y la autenticación quedan pendientes para la integración con
> Supabase. No se debe exponer la `service_role` en el frontend.

## Estructura

```
docs/
  PLAN.md         Plan de trabajo y estado de avance
  data-contract.md
  design/         Mockups originales de Stitch y sistema de diseño
src/
  components/     UI compartida, badges de dominio y shell de la aplicación
  data/           Seed determinista y repositorio localStorage
  domain/         Tipos, catálogo y selectores de negocio
  features/       Subcomponentes, formularios y drawers por módulo
  lib/            Formato, CSV, paginación y utilidades
  pages/          Pantallas enlazadas por React Router
  store/          Estado global con Zustand (inventario, tema, toasts)
  styles/         Tokens semánticos y Tailwind v4
```

## Notas

- Los mockups originales se conservan en `docs/design/mockups/` como referencia visual.
- Las fuentes (Outfit, Geist y Geist Mono) se sirven localmente vía Fontsource.
- El plan de trabajo y las fases entregadas están en `docs/PLAN.md`.
