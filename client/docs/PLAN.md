# Plan de trabajo — Ferretería La Tuerca

> **Fuente de verdad:** `Plan_Accion_Inventario.xlsx`. Este documento resume el
> trabajo del frontend, las decisiones tomadas y el estado actual. Cuando haya
> diferencias, manda el Excel.
>
> **Última actualización:** 5 de diciembre de 2026.
>
> **Rama actual:** `main` (con `dev` local sincronizada).
>
> **Estado general:** MVP local del frontend cerrado (Bloques A, B y C: Inventario
> con CSV y Solo alertas, Dashboard MVP, ventana Buscar, ventana Reportes con
> historial + análisis y ramas Git locales). Remoto GitHub, Auth y backend
> Supabase pendientes.

---

## 1. Resumen del estado

El frontend está funcional con datos de demostración persistidos en `localStorage`,
pero toda la aplicación consume una interfaz asíncrona de repositorio. Cuando exista
el backend de Supabase, solo se sustituye el adaptador local; las páginas no deberían
necesitar cambios de arquitectura.

- 9 rutas activas: Dashboard, Buscar, Inventario, Movimientos, Nuevo movimiento,
  Productos, Detalle de producto, Reportes y Styleguide.
- 1,248 SKUs de demostración en 5 categorías.
- 7 alertas de stock: 1 `sin_stock` y 6 `bajo`; 2 de ellas con matiz visual crítico.
- Contrato de datos documentado en `docs/data-contract.md`.
- Inventario exporta CSV filtrado con BOM y tiene filtro “Solo alertas”.
- Dashboard muestra los 4 contadores del MVP y permite actualizar métricas.
- Buscar permite consulta por SKU, código de barras o nombre, con tarjeta de
  detalle y accesos directos.
- Reportes muestra arriba el historial de movimientos (rango desde fecha elegida
  hasta hoy, filtros por tipo y producto, paginación, modal de observaciones y
  CSV) y abajo el análisis del inventario.
- Pruebas: 37 unitarias y 15 E2E, todas en verde.
- Verificación: `typecheck`, `lint`, `test`, `test:e2e` y `build` correctos.

---

## 2. Decisiones tomadas

### Stack y alcance

- **Stack:** React + Vite + TypeScript + Tailwind v4, sin CDN.
- **Diseño:** se conserva el look actual 1:1; no se rediseñan pantallas.
- **Alcance de esta iteración:** alinear el frontend con el plan del Excel y dejar
  preparada la capa de datos para Supabase. No se añadieron pantallas nuevas.
- **Cifras:** todas se derivan de los datos; nada hardcodeado en la UI.

### Backend y autenticación

- **Backend definitivo:** Supabase.
- **Ahora:** `localStorage` es un adaptador temporal, no una decisión final.
- **Seguridad:** el frontend usará únicamente la `anon key` + RLS. La
  `service_role` nunca se expone en el cliente.
- **Auth:** inicio de sesión, autenticación, RLS y cliente de Supabase se dejan
  explícitamente para el final.
- **Usuario demo:** mientras no exista auth, se usa un usuario temporal de los datos
  de demostración.

### Dominio

- **Estados de stock:** solo 3 estados lógicos.
  - `sin_stock`: `qty <= 0`.
  - `bajo`: `0 < qty <= minStock`.
  - `normal`: `qty > minStock`.
  - “Crítico” no es un estado: es un matiz visual de `bajo` cuando
    `qty <= minStock / 2`.
- **Movimientos:** 4 tipos.
  - `ingreso`: suma.
  - `salida`: resta.
  - `ajuste_positivo`: suma por corrección de conteo.
  - `ajuste_negativo`: resta por corrección, merma o daño.
- **Cantidad:** siempre positiva; el signo se deriva del tipo.
- **Fecha:** `movementDate` es la fecha de negocio (`YYYY-MM-DD`, local).
  `createdAt` es solo auditoría.
- **Observaciones:** campo `observations`; se conservan también `reason` y
  `reference`.
- **Almacén:** uno por defecto (`isDefault`). El stock se centraliza y la UI no
  muestra selector de ubicación.
- **Categorías:** dinámicas desde `data.categories`; se eliminaron los IDs y
  etiquetas hardcodeadas de formularios y filtros. El seed usa Tornillería,
  Plomería, Pinturas, Herramientas y Construcción.
- **Producto:** obligatorios SKU/código, nombre, unidad, grupo/categoría y stock
  mínimo. Opcionales: marca, proveedor, costo, precio, punto de reorden, cantidad de
  reorden y código de barras.
- **Inventario vs Productos:** Inventario es stock operativo; Productos es el
  maestro. Se enlazan mediante drawer/ficha y kardex.

### Reportes

- El plan del Excel pide que Reportes muestre arriba el historial de movimientos
  (fecha, tipo, producto) y abajo el análisis.
- La pantalla ya implementa ambos bloques: arriba el historial filtrable por rango
  de fechas (desde fecha elegida hasta hoy), tipo de movimiento y producto, con
  paginación, detalle de observaciones largas en modal y exportación CSV; abajo el
  análisis del inventario (valorización, rotación, merma y flujo diario).

---

## 3. Cambios realizados en esta sesión

### 3.1 Tipos y dominio

- `src/domain/types.ts`
  - 3 estados de stock y 4 tipos de movimiento.
  - `quantity` positiva, `movementDate`, `observations`.
  - `Warehouse` reemplaza a `Location`.
  - `Product` con 5 campos obligatorios y opcionales; se eliminaron
    `subcategory`, `priceWholesale`, `locationId` y `locationDetail`.
  - Se añadieron `ProductInput`, `MovementInput`, `MovementResult` y `KardexRow`.
- `src/domain/movements.ts` (nuevo)
  - Utilidades de signo, delta, fecha local `YYYY-MM-DD` y parseo seguro de fechas
    de negocio.
- `src/domain/catalog.ts`
  - Metadatos de los 3 estados y 4 tipos.
  - Categorías dinámicas con `getCategoryLabel` / `getCategoryMap`.
  - Motivos por tipo de movimiento y unidades disponibles.
- `src/domain/selectors.ts`
  - Estados, alertas, stats, valorización, rotación, merma y kardex alineados a
    `quantity` positiva + `movementDate`.
  - `isCriticalStock` para el matiz visual.
  - Stock total centralizado y helpers por almacén.

### 3.2 Capa de datos

- `src/data/repository.ts`
  - Interfaz asíncrona y granular `InventoryRepository`:
    `getSnapshot`, `createProduct`, `updateProduct`, `setProductActive`,
    `registerMovement`, `resetDemo`.
  - `RepoResult<T>` con códigos: `DUPLICATE_SKU`, `INSUFFICIENT_STOCK`,
    `NOT_FOUND`, `INACTIVE_PRODUCT`, `VALIDATION`, `UNKNOWN`.
- `src/data/localRepository.ts`
  - Adaptador temporal completo sobre `localStorage`, con latencia simulada.
  - Valida SKU único, stock suficiente, cantidades positivas y fechas no futuras.
  - Crea productos con stock cero en el almacén por defecto.
  - Registra movimientos y actualiza el stock.
  - `resetDemo` elimina el snapshot local.
- `src/data/mappers.ts` (nuevo)
  - Tipos de fila `snake_case` para Supabase y funciones `toProduct`,
    `toStockRecord`, `toMovement`.
- `src/data/seed.ts`
  - Un solo almacén por defecto.
  - Productos con el nuevo modelo.
  - Movimientos con los 4 tipos, cantidad positiva, fecha de negocio y
    observaciones.
  - `SEED_VERSION = 2` para invalidar el snapshot viejo de `localStorage`.
  - Se eliminaron ubicaciones, subcategorías y precios mayoreo del seed.

### 3.3 Store

- `src/store/useInventoryStore.ts`
  - Acciones asíncronas: `initialize`, `refresh`, `resetDemo`, `createMovement`,
    `saveProduct`, `toggleProductActive`.
  - Estado de carga (`status`, `error`, `isRefreshing`).
  - Resultados `RepoResult` en lugar de objetos `{ ok, error, movement }`
    ad-hoc.
  - Actualización optimista del snapshot en memoria tras una operación exitosa.
- `src/components/layout/sidebar.tsx`
  - El reset demo espera la operación asíncrona antes de mostrar el toast.

### 3.4 Pantallas y componentes

- `src/pages/new-movement.tsx`
  - Selector de los 4 tipos, cantidad positiva, fecha de negocio, motivo,
    referencia, observaciones y responsable.
  - Vista previa de existencia final y estado resultante.
  - Bloqueo de envío si el movimiento dejaría stock negativo.
- `src/features/products/product-form.tsx`
  - Formulario con 5 campos obligatorios y sección de opcionales.
  - Categorías dinámicas, sin enum hardcodeado.
  - Validación con Zod y manejo de errores del repositorio.
- `src/pages/inventory.tsx`
  - Filtros por los 3 estados y filtro combinado “Solo alertas”.
  - Columna de almacén/categoría y búsqueda tolerante a campos opcionales.
  - Exportación CSV con BOM que respeta búsqueda, categoría y estado activos.
  - Acción por fila “Actualizar stock” alineada a los tipos nuevos.
- `src/pages/dashboard.tsx`
  - Cuatro KPIs del MVP: total de productos, total de movimientos, sin stock y
    stock bajo.
  - Enlace “Ver N alertas de stock” que abre Inventario con `estado=alertas`.
  - Botón “Actualizar dashboard” con spinner y toast de confirmación.
  - Alertas y badges con los 3 estados + matiz crítico.
  - Últimos movimientos con cantidad firmada calculada.
  - Reposición con proveedor opcional.
- `src/pages/search.tsx`
  - Búsqueda por SKU, código de barras o nombre con autofocus y Enter.
  - Tarjeta de detalle con existencia, estado, mínimo, reorden, costo, precio,
    proveedor, almacén y código de barras.
  - Resultados múltiples ordenados por coincidencia exacta y productos activos.
  - Acceso directo a registrar movimiento y a la ficha completa; estado vacío
    cuando no hay coincidencias.
- `src/components/layout/nav.ts` y `topbar.tsx`
  - Sexta ventana “Buscar” en la navegación principal.
  - El buscador del topbar redirige a `/buscar?q=...`.
- `src/pages/movements.tsx`
  - Historial por `movementDate`, filtros por los 4 tipos, CSV y detalle con
    observaciones/almacén.
- `src/pages/product-detail.tsx`
  - Ficha con campos opcionales tolerantes a `undefined`.
  - Existencias por almacén y kardex con la nueva fecha/tipos.
- `src/features/inventory/ProductDrawer.tsx`
  - Drawer alineado a almacén único, categorías dinámicas y campos opcionales.
- `src/components/ui/status-badge.tsx`
  - Soporta el matiz `critical` sobre el estado `bajo`.
- `src/pages/styleguide.tsx`
  - Ejemplos actualizados a los 3 estados y 4 tipos.

### 3.5 Pruebas y documentación

- `src/domain/selectors.test.ts`: umbrales de los 3 estados, flujo diario y kardex.
- `src/data/seed.test.ts`: 7 alertas, 2 críticas visuales, almacén único,
  cantidades positivas y fechas de negocio.
- `src/data/localRepository.test.ts` (nuevo): contrato del repositorio, SKU
  duplicado, stock insuficiente, fechas futuras y persistencia.
- `src/store/useInventoryStore.test.ts`: acciones asíncronas y flujo de
  aceptación.
- `tests/e2e/acceptance.spec.ts` y `tests/e2e/a11y.spec.ts`: actualizados a
  `ingreso`, `Stock bajo` y `Normal`.
- `docs/data-contract.md` (nuevo): contrato completo, mapeo a Supabase, reglas de
  RLS y recomendaciones de RPC/transacciones.
- `README.md`: modelo de datos, persistencia y estado actual actualizados.
- `PLAN.md`: este documento.

### 3.6 Bloque A — cierre de brechas del plan (5 dic 2026)

- **T-19 / MVP-09 — Inventario**
  - Botón `Exportar CSV` con UTF-8 BOM que exporta todas las filas filtradas
    (búsqueda, categoría y estado), no solo la página visible.
  - Filtro `Solo alertas` que combina `sin_stock` + `bajo` con contador propio.
  - Acción por fila renombrada a `Actualizar stock`.
  - `tests/e2e/acceptance.spec.ts` verifica el filtro, el nombre del archivo, el
    BOM y que el CSV tenga las 7 alertas + encabezado.
- **T-24 / MVP-01, MVP-02 y MVP-03 — Dashboard**
  - Cuatro tarjetas: total de productos activos, total de movimientos, sin stock
    y stock bajo.
  - Enlace `Ver N alertas de stock` hacia `/inventario?estado=alertas`.
  - Botón `Actualizar dashboard` conectado a `store.refresh`, con spinner y
    toast; bloquea doble clic mientras actualiza.
- **T-03 — Git**
  - Rama local `master` renombrada a `main` y rama `dev` creada.
  - Remoto GitHub pendiente: no hay `gh` instalado ni URL de remoto configurada.
- **Pruebas**
  - `src/domain/selectors.test.ts` usa una fecha fija (`BASE_DATE`) para no
    depender del día de ejecución.
  - E2E: de 10 a 12 pruebas, todas en verde.

### 3.7 Bloque B — ventana Buscar (5 dic 2026)

- **T-21 / MVP-12 — Buscar**
  - Nueva ruta `/buscar` con input `autoFocus` y búsqueda al presionar Enter.
  - Acepta SKU, código de barras o nombre; prioriza coincidencia exacta, luego
    prefijos y por último productos activos.
  - Tarjeta de detalle con existencia actual, estado, mínimo, punto de reorden,
    costo, precio, proveedor, almacén y código de barras.
  - Acceso directo contextual a movimiento (`Reponer stock` o `Registrar salida`)
    y a la ficha completa. Los productos inactivos no permiten mover stock.
  - Lista de coincidencias cuando hay más de un resultado y estado vacío amigable
    con acción para limpiar la búsqueda.
- **T-05 — Navegación**
  - `Buscar` se agrega al menú principal como sexta ventana.
  - El buscador del topbar ahora abre `/buscar?q=...`.
- **Pruebas**
  - `src/domain/selectors.test.ts`: búsqueda exacta, por código de barras,
    prefijo, nombre, inactivos al final y término vacío.
  - E2E: autofocus, Enter, coincidencias múltiples, tarjeta y estado vacío.
  - E2E: de 12 a 14 pruebas, todas en verde.

### 3.8 Bloque C — ventana Reportes (5 dic 2026)

- **T-28 / T-30 / MVP-10 y MVP-11 — Reportes**
  - `src/pages/reports.tsx` reorganizada con **Historial de movimientos** arriba
    y **Análisis del inventario** abajo.
  - Selector de fecha inicial (`Desde`, hasta hoy) con rangos rápidos (7, 30 y 90
    días), filtro por tipo de movimiento con contadores y búsqueda por SKU/nombre.
  - Tabla con fecha, folio, código, producto, tipo, cantidad firmada,
    observaciones truncadas y botón `Ver` para abrir el modal de detalle completo.
  - Paginación de 12 registros, estado vacío con botón `Limpiar filtros` y
    exportación del historial filtrado en CSV (`reporte-movimientos.csv`).
- **Dominio y utilidades**
  - `src/domain/selectors.ts`: `getMovementsInRange` y
    `sortMovementsNewestFirst` usando fechas de negocio `YYYY-MM-DD`.
  - `src/lib/format.ts`: `formatDate` para fechas de movimiento.
- **Pruebas**
  - `src/domain/selectors.test.ts`: 4 pruebas nuevas de rango de fechas y orden
    (37 unitarias en total).
  - `tests/e2e/acceptance.spec.ts`: prueba E2E de Reportes (rango de fechas,
    filtros, paginación, modal de observaciones y CSV; 15 E2E en total).

---

## 4. Contrato de datos (resumen)

La definición completa está en `docs/data-contract.md`.

```ts
interface InventoryRepository {
  getSnapshot(): Promise<AppData>
  createProduct(input: ProductInput): Promise<RepoResult<Product>>
  updateProduct(id: string, input: ProductInput): Promise<RepoResult<Product>>
  setProductActive(id: string, active: boolean): Promise<RepoResult<void>>
  registerMovement(input: MovementInput): Promise<RepoResult<MovementResult>>
  resetDemo(): Promise<void>
}
```

Reglas clave:

- Las páginas y componentes nunca hablan directo con `localStorage` ni con
  Supabase.
- Los errores de negocio se devuelven como `RepoResult`, no como excepciones.
- `registerMovement` debe ser atómico en Supabase (RPC/transacción): validar
  stock, insertar movimiento y actualizar saldo.
- El frontend no debe calcular el saldo definitivo cuando exista backend.
- `resetDemo` es exclusivo del adaptador local.

---

## 5. Estado actual por área

| Área | Estado | Notas |
| --- | --- | --- |
| Design system | Terminado | Tokens claro/oscuro, componentes y styleguide. |
| Shell y navegación | Terminado | Sidebar, topbar, rutas y responsive. |
| Dominio | Terminado | 3 estados, 4 tipos, fechas y unidades. |
| Repositorio local | Terminado | Contrato async + localStorage + validaciones. |
| Store | Terminado | Acciones async y estado de carga/error. |
| Pantallas | Terminado en MVP local | Las 6 ventanas principales implementadas (incluyendo Reportes historial + análisis). |
| Inventario / Dashboard MVP | Terminado | CSV filtrado, Solo alertas, 4 KPIs y refresh. |
| Búsqueda | Terminado | `/buscar`: autofocus, Enter, tarjeta de detalle y accesos directos. |
| Reportes | Terminado en MVP local | Historial por fechas/filtros/paginación/modal + análisis e inventario. |
| Seed demo | Terminado | 1,248 SKUs, 7 alertas, valorización $482,950. |
| Tests unitarios | Terminado | 37 pruebas. |
| Tests E2E | Terminado | 15 pruebas. |
| Git / ramas | Parcial | `main` y `dev` en local; remoto GitHub pendiente. |
| Supabase | Pendiente | Espera esquema/RPC del compañero de backend. |
| Auth/RLS | Pendiente | Se deja para el final por decisión del equipo. |
| Deploy | Pendiente | No hay remoto Git configurado. |

---

## 6. Flujo de aceptación

1. Abrir `/movimientos/nuevo?producto=FER-1042&tipo=ingreso`.
2. Verificar existencia actual 2 y estado `bajo` con matiz crítico.
3. Capturar cantidad 10, fecha de hoy y motivo.
4. La vista previa debe mostrar existencia final 12 y estado `normal`.
5. Guardar el movimiento.
6. Verificar:
   - Stock de `FER-1042`: 2 → 12.
   - Estado: `bajo` → `normal`.
   - Alertas: 7 → 6.
   - Movimiento visible en historial y kardex.
   - Dashboard y Reportes recalculan.
7. Recargar la página: el cambio debe persistir.

---

## 7. Fases

### Fase 0 — Base del proyecto ✅

- Vite + React + TS + Tailwind v4, lint, typecheck, Vitest y Playwright.
- Fuentes self-hosted (Outfit, Geist, Geist Mono).
- README con install/dev/build/reset.
- **DoD:** `npm run dev`, lint y typecheck correctos.

### Fase 1 — Design system funcional ✅

- Tokens semánticos claro/oscuro.
- Componentes compartidos: Button, Badge, Card, KpiCard, DataTable, Field,
  Select, Textarea, Modal, Pagination, EmptyState, Toast y gráfica.
- A11y: foco visible, contraste AA, badges sin `role="status"` y acciones con
  contexto.
- Ruta `/styleguide`.
- **DoD:** axe sin violaciones en las rutas principales.

### Fase 2 — Shell y navegación ✅

- `AppShell` con sidebar, topbar y badge de alertas derivado.
- Rutas completas y navegación por teclado.
- Responsive: sidebar móvil y tablas convertidas en tarjetas.
- Skip link, landmarks y encabezados.
- **DoD:** navegación completa y accesible.

### Fase 3 — Dominio y datos ✅

- Tipos: Product, Category, Warehouse, StockRecord, Movement, Supplier, User.
- `repository.ts` + `localRepository.ts` + `mappers.ts`.
- Seed determinista y selectores de negocio.
- Formato es-MX (MXN, unidades, fechas y folios).
- Tests de umbrales, kardex, valorización y no-stock-negativo.
- **DoD:** 1,248 SKUs, $482,950 y pruebas verdes.

### Fase 4 — Pantallas ✅ (MVP local)

- Dashboard, Buscar, Inventario, Movimientos, Nuevo movimiento, Productos,
  Detalle, Reportes y Styleguide.
- Formularios con validación, vista previa y bloqueo de stock negativo.
- Exportación CSV en Movimientos, Reportes e Inventario, y reset demo.
- Dashboard con los 4 contadores del MVP, acceso a alertas y actualización manual.
- Buscador con autofocus, Enter, tarjeta de detalle y accesos a movimiento.
- Reportes con historial por rango de fechas, filtros, paginación, modal de
  observaciones y análisis abajo.
- E2E del flujo principal, CSV de inventario, búsqueda, reportes y accesibilidad.
- **DoD:** flujo de aceptación sobrevive a recarga.

### Fase 5 — Supabase e integración ⏳

- Esquema de base de datos y RLS definidos por el compañero de backend.
- Adaptador `supabaseRepository` implementando `InventoryRepository`.
- RPC/transacción para `registerMovement`.
- `createProduct`/`updateProduct` con validación de SKU único en servidor.
- Snapshot inicial desde Supabase.
- Reemplazar `localRepository` sin tocar páginas.
- **DoD:** flujo de aceptación completo contra Supabase.

### Fase 6 — Auth y despliegue ⏳

- Inicio de sesión y sesión persistente.
- Roles (`dueno`, `almacen`, `mostrador`) y RLS.
- Usuario demo temporal mientras se prueba.
- Deploy del frontend y variables de entorno.
- **DoD:** app desplegada con auth y sin exponer `service_role`.

---

## 8. Pendientes priorizados

### Prioridad alta

1. Definir el esquema de Supabase y las políticas RLS.
2. Implementar el adaptador de Supabase respetando el contrato actual.
3. Implementar `registerMovement` como RPC atómica.
4. Probar el flujo de aceptación contra el backend real.
5. Configurar remoto GitHub (las ramas `main`/`dev` ya existen en local).

### Prioridad media

6. Eliminar el adaptador local del build de producción.
7. Añadir pruebas del adaptador de Supabase.
8. Configurar CI (typecheck, lint, tests y build).
9. Pulir detalles menores en UI (marca `undefined` en `ProductDrawer`, usar
   `getCategoryLabel` en análisis de `reports.tsx`, alinear filtro de inactivos
   y columna de unidad en `inventory.tsx`).

### Prioridad baja / siguiente ciclo

10. Traslados entre almacenes.
11. Conteo físico guiado.
12. Reposición con cantidad sugerida y orden de compra.
13. Proveedores como módulo.
14. Roles y auditoría detallada.
15. IVA, precios mayoreo, lotes/caducidad.
16. PWA/offline.

---

## 9. Riesgos y notas

- **Ramas locales:** existen `main` y `dev` sincronizadas en local, pero todavía
  no hay URL de GitHub configurada. El plan original pide GitHub y ambas ramas.
- **`localStorage` es temporal:** no debe tratarse como la persistencia final.
- **Seed versionado:** al cambiar `SEED_VERSION`, los datos viejos se invalidan y se
  vuelven a sembrar.
- **Fechas:** usar `movementDate` para periodos y reportes; `createdAt` solo para
  auditoría.
- **Cálculo de saldo:** en Supabase el saldo definitivo lo calcula el servidor.
  Evitar duplicar esa lógica en el cliente.
- **Seguridad:** nunca incluir `service_role` en variables de Vite ni en el
  frontend.

---

## 10. Verificación

Ejecutado en esta sesión:

```bash
npm run typecheck   # ✅
npm run lint        # ✅
npm run test        # ✅ 37 pruebas
npm run test:e2e    # ✅ 15 pruebas
npm run build       # ✅
```

También se verificó el flujo de aceptación en navegador y la recarga con
persistencia en `localStorage`.

Para desarrollo diario basta con:

```bash
npm run dev
```

`npm run build` solo es necesario para producción.

---

## 11. Estructura

```text
docs/
  PLAN.md                   este documento
  data-contract.md          contrato de datos y guía para Supabase
  design/                   mockups + design system original
src/
  components/
    domain/                 badges ligados al negocio (StatusBadge, MovementBadge)
    layout/                 shell, sidebar, topbar, nav y theme-toggle
    ui/                     primitivos genéricos reutilizables
  data/
    seed.ts                 datos deterministas de demostración
    repository.ts           contrato async
    localRepository.ts      adaptador temporal localStorage
    mappers.ts              snake_case ↔ camelCase para Supabase
  domain/
    types.ts                modelo de dominio
    movements.ts            signos, deltas y fechas
    catalog.ts              metadatos, categorías, motivos y unidades
    selectors.ts            KPIs, estados, kardex, rotación y merma
  features/                 subcomponentes, formularios y drawers por módulo
  lib/                      formato, CSV, paginación y utilidades
  pages/                    pantallas enlazadas por React Router
  store/                    Zustand (inventario, tema, toasts)
  styles/                   tokens semánticos y Tailwind v4
tests/e2e/                  Playwright (flujo y accesibilidad)
```

---

## 12. Comandos

```bash
npm install
npm run dev
npm run lint
npm run typecheck
npm run test
npm run test:e2e
npm run build
npm run preview
npm run format
npm run format:check
```
