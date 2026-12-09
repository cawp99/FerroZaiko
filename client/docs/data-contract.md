# Contrato de datos (frontend ↔ Supabase)

Este documento fija el contrato que ya consume el frontend. El adaptador actual
(`src/data/localRepository.ts`) usa `localStorage`, pero implementa la misma
interfaz asíncrona que deberá implementar el adaptador de Supabase. Las páginas y
los componentes **no** acceden a `localStorage` ni a Supabase directamente.

## Interfaz

```ts
interface InventoryRepository {
  getSnapshot(): Promise<AppData>
  getDashboardKpis(): Promise<RepoResult<DashboardKpis>>
  createCategory(name: string): Promise<RepoResult<Category>>
  createProduct(input: ProductInput): Promise<RepoResult<Product>>
  updateProduct(id: string, input: ProductInput): Promise<RepoResult<Product>>
  setProductActive(id: string, active: boolean): Promise<RepoResult<void>>
  registerMovement(input: MovementInput): Promise<RepoResult<MovementResult>>
  resetDemo(): Promise<void>
}
```

`RepoResult<T>` es un resultado explícito, sin excepciones para errores de negocio:

```ts
type RepoResult<T> =
  { ok: true; data: T } | { ok: false; error: { code: RepoErrorCode; message: string } }
```

Códigos previstos: `DUPLICATE_SKU`, `INSUFFICIENT_STOCK`, `NOT_FOUND`,
`INACTIVE_PRODUCT`, `VALIDATION`, `UNKNOWN`.

- `createCategory(name)` busca el grupo por nombre sin distinguir mayúsculas y
  devuelve el existente o crea uno nuevo (igual que el backend).
- `getDashboardKpis()` devuelve los 5 contadores del dashboard en una sola
  llamada; en el adaptador local se calculan con los mismos selectores.

## Modelo de dominio

- **Producto** (`products`): `id` opaco, `sku` único, `name`, `unit`,
  `categoryId` y `minStock` obligatorios. Opcionales: `price` y `barcode`.
  `active` controla la baja lógica.
- **Categorías** (`categories`): se leen de `data.categories`; pueden tener
  `parentId` (subcategorías). Los formularios agrupan por padre y permiten elegir
  cualquier nivel. No hay IDs hardcodeados en formularios ni filtros.
- **Almacén** (`warehouses`): el movimiento elige el almacén destino/origen; el
  stock se calcula por producto y almacén.
- **Stock** (`stock`): una fila por producto y almacén (`productId`,
  `warehouseId`, `qty`). El total del producto es la suma de sus filas.
- **Movimiento** (`movements`): `id`, `folio`, `productId`, `type`, `quantity`,
  `warehouseId`, `movementDate`, `createdAt`, `userId`; opcionales `unitCost`
  (solo ingreso / ajuste positivo), `referenceType` (texto libre) y
  `observations`.

### Estados de stock

Solo existen tres estados lógicos:

| Estado      | Regla                 |
| ----------- | --------------------- |
| `sin_stock` | `qty <= 0`            |
| `bajo`      | `0 < qty <= minStock` |
| `normal`    | `qty > minStock`      |

“Crítico” no es un estado: es un matiz visual para `bajo` cuando
`qty <= minStock / 2`.

### Tipos de movimiento

`quantity` siempre es positiva; el signo se deriva del tipo:

| Tipo              | Efecto sobre el stock |
| ----------------- | --------------------- |
| `ingreso`         | `+quantity`           |
| `salida`          | `−quantity`           |
| `ajuste_positivo` | `+quantity`           |
| `ajuste_negativo` | `−quantity`           |

Reglas del repositorio:

- No se permiten cantidades `<= 0`.
- No se permiten existencias negativas (`INSUFFICIENT_STOCK`).
- No se permiten fechas futuras; `movementDate` usa `YYYY-MM-DD` (fecha local).
- `createdAt` es solo auditoría; las consultas por periodo usan `movementDate`.

## Mapeo snake_case ↔ camelCase

`src/data/mappers.ts` contiene las filas esperadas de Supabase y las funciones
`toProduct`, `toStockRecord` y `toMovement`. Las columnas previstas son:

- `products`: `id, sku, name, barcode, category_id, unit_of_measure, min_stock,
  sale_price, is_active`. El dominio lo expone como `price`; el adaptador
  traduce `sale_price` ↔ `price`.
- `stock`/balance: `product_id, warehouse_id, quantity_on_hand`.
- `movements`: `id, folio, product_id, movement_type, quantity, unit_cost,
  reference_type, observations, created_by, movement_date, created_at`.

## Integración con Supabase

1. El frontend usará **solo la anon key** y RLS. La `service_role` nunca se
   expone en el cliente.
2. `getSnapshot()` se reemplazará por consultas a `products`, `categories`,
   `warehouses`, `stock` y `movements` (o una vista/RPC de snapshot).
3. `registerMovement()` debe ejecutarse dentro de una transacción/RPC en el
   servidor: validar stock, insertar el movimiento y actualizar el saldo de forma
   atómica. El frontend no debe calcular el saldo definitivo.
4. `createProduct()` y `updateProduct()` validan el SKU único en la base de datos
   y devuelven `DUPLICATE_SKU` cuando corresponda.
5. `resetDemo()` es exclusivo del adaptador local; en Supabase será un RPC de
   desarrollo o no existirá.

Mientras el backend no exista, `localRepository` simula latencia y aplica las
mismas reglas para que el cambio de adaptador no obligue a reescribir páginas.

### Selección del adaptador

`VITE_DATA_SOURCE=supabase` conecta el repositorio real; cualquier otro valor (o
`MODE=test`) usa `localRepository`. En desarrollo, si
`VITE_DEV_AUTH_EMAIL` y `VITE_DEV_AUTH_PASSWORD` están definidas, el store hace
auto-login con `signInWithPassword` antes de leer el snapshot. Esas variables
`VITE_*` quedan dentro del bundle: el atajo es exclusivamente de desarrollo.
