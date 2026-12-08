# FerroZaiko

Aplicación web de inventario para ferretería, construida con React 19 + Vite +
TypeScript + Tailwind CSS v4. Permite operar con datos de demostración locales o
contra el backend real de Supabase, siempre a través de una capa de repositorio
asíncrona.

## Requisitos

- Node.js 20 o superior (probado con Node 26).
- npm 10 o superior.
- Opcional para el modo real: un proyecto de Supabase con el esquema y los datos
  del backend (`../server`).

## Puesta en marcha

```bash
npm install
cp .env.example .env.local
npm run dev
```

Abre la URL que imprime Vite (por defecto `http://localhost:5173`). Sin configurar
nada más, la aplicación arranca en **modo local** con datos de demostración.

## Scripts

| Script                 | Descripción                                                            |
| ---------------------- | ---------------------------------------------------------------------- |
| `npm run dev`          | Servidor de desarrollo con HMR.                                        |
| `npm run build`        | Typecheck y build de producción en `dist/`.                            |
| `npm run preview`      | Sirve el build de producción.                                          |
| `npm run typecheck`    | Verifica TypeScript sin emitir.                                        |
| `npm run lint`         | Ejecuta Oxlint.                                                        |
| `npm run test`         | Tests unitarios con Vitest.                                            |
| `npm run test:watch`   | Tests unitarios en modo watch.                                         |
| `npm run test:e2e`     | Tests E2E con Playwright (requiere `npx playwright install chromium`). |
| `npm run format`       | Formatea con Prettier.                                                 |
| `npm run format:check` | Comprueba el formato sin escribir archivos.                            |

## Rutas

- `/` — Dashboard: total de productos y movimientos, sin stock, stock bajo, alertas y actualización manual.
- `/inventario` — Existencias con filtros por categoría/estado, “Solo alertas”, exportación CSV y drawer con kardex.
- `/movimientos` — Historial filtrable con exportación CSV.
- `/movimientos/nuevo` — Alta de entradas, salidas y ajustes con vista previa del stock y selección de almacén.
- `/productos` — Catálogo, alta/edición dinámica por unidad y activación/desactivación.
- `/productos/:sku` — Ficha completa, existencias por almacén y kardex.
- `/reportes` — Valorización, rotación, merma, flujo diario y exportación.
- `/styleguide` — Tokens y componentes del sistema de diseño (solo en desarrollo).

## Modelo de datos

- Productos con unidad de medida (pieza, caja, bulto, tramo, cubeta o metro),
  categoría, stock mínimo, precio y código de barras opcional.
- Stock por producto y almacén. El formulario de movimientos permite elegir el
  almacén y propone el marcado como predeterminado; el sidebar muestra ese mismo
  almacén por defecto.
- Semáforo de existencias con tres estados:
  - **Sin stock:** 0 unidades o menos.
  - **Bajo:** más de 0 y hasta el mínimo. “Crítico” es solo un matiz visual cuando
    está en la mitad o menos del mínimo.
  - **Normal:** por encima del mínimo.
- Los movimientos tienen cantidad siempre positiva y cuatro tipos: `ingreso`,
  `salida`, `ajuste_positivo` y `ajuste_negativo`. Nunca permiten existencias
  negativas.
- El seed local genera 1,248 SKUs en cinco categorías —Tornillería (486),
  Plomería (318), Pinturas (302), Herramientas (100) y Construcción (42)—, un
  almacén por defecto y 7 alertas de stock (1 sin stock y 6 bajas).
- El contrato de datos completo está en `docs/data-contract.md`.

## Persistencia y capa de datos

Todas las páginas consumen la interfaz asíncrona `InventoryRepository`
(`src/data/repository.ts`); nunca acceden directamente a `localStorage` ni a
Supabase. El adaptador se elige con `VITE_DATA_SOURCE`:

- **Modo local (`local`):** `src/data/localRepository.ts` persiste la información
  en `localStorage` bajo la clave `ferreteria.v1`. El botón **Restablecer datos
  demo** del sidebar vuelve a sembrar los datos iniciales y solo se muestra en
  este modo.
- **Modo Supabase (`supabase`):** `src/data/supabaseRepository.ts` lee categorías,
  almacenes, productos, saldos y movimientos desde las tablas del backend. Las
  altas de movimientos usan la RPC `register_inventory_movement`, mientras que los
  productos se crean/actualizan respetando RLS.

El tema claro/oscuro se guarda en `ferreteria.theme`. Los tests unitarios usan el
repositorio local y los E2E levantan la app con el servidor de Vite.

## Estructura

```
docs/
  PLAN.md         Plan de trabajo y estado de avance
  data-contract.md
  design/         Mockups originales de Stitch y sistema de diseño
src/
  components/     UI compartida, badges de dominio y shell de la aplicación
  data/           Seed determinista, adaptadores local/Supabase, mappers y errores
  domain/         Tipos, catálogo y selectores de negocio
  features/       Subcomponentes, formularios y drawers por módulo
  lib/            Cliente de Supabase, formato, CSV, paginación y utilidades
  pages/          Pantallas enlazadas por React Router
  store/          Estado global con Zustand (inventario, tema, toasts)
  styles/         Tokens semánticos y Tailwind v4
  test/           Configuración de pruebas unitarias
tests/
  e2e/            Pruebas de aceptación y accesibilidad con Playwright
```

## Notas

- Los mockups originales se conservan en `docs/design/mockups/` como referencia visual.
- Las fuentes (Outfit, Geist y Geist Mono) se sirven localmente vía Fontsource.
- El backend y sus migraciones viven en `../server`.
- El plan de trabajo y las fases entregadas están en `docs/PLAN.md`.
