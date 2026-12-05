# Contrato de datos (frontend ↔ Supabase)

Este documento fija el contrato que ya consume el frontend. El adaptador actual
(`src/data/localRepository.ts`) usa `localStorage`, pero implementa la misma
interfaz asíncrona que deberá implementar el adaptador de Supabase. Las páginas y
los componentes **no** acceden a `localStorage` ni a Supabase directamente.

## Interfaz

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

`RepoResult<T>` es un resultado explícito, sin excepciones para errores de negocio:

```ts
type RepoResult<T> =
  { ok: true; data: T } | { ok: false; error: { code: RepoErrorCode; message: string } }
```

Códigos previstos: `DUPLICATE_SKU`, `INSUFFICIENT_STOCK`, `NOT_FOUND`,
`INACTIVE_PRODUCT`, `VALIDATION`, `UNKNOWN`.

## Modelo de dominio

- **Producto** (`products`): `id` opaco, `sku` único, `name`, `unit`,
  `categoryId` y `minStock` obligatorios. Opcionales: `brand`, `supplierId`,
  `cost`, `price`, `reorderPoint`, `reorderQty`, `barcode`. `active` controla la
  baja lógica.
- **Categorías** (`categories`): se leen de `data.categories`; no hay IDs
  hardcodeados en formularios ni filtros. El seed usa cinco categorías de
  demostración.
- **Almacén** (`warehouses`): un solo almacén por defecto (`isDefault: true`) en
  esta versión. El stock se centraliza y la UI no muestra selector de ubicación.
- **Stock** (`stock`): una fila por producto y almacén (`productId`,
  `warehouseId`, `qty`). El total del producto es la suma de sus filas.
- **Movimiento** (`movements`): `id`, `folio`, `productId`, `type`, `quantity`,
  `warehouseId`, `movementDate`, `createdAt`, `userId`; opcionales `reason`,
  `reference`, `observations`.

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

- `products`: `id, sku, name, brand, category_id, supplier_id, unit, cost,
price, min_stock, reorder_point, reorder_qty, barcode, active`.
- `stock`/balance: `product_id, warehouse_id, stock`.
- `movements`: `id, folio, product_id, type, quantity, warehouse_id, reason,
reference, observations, created_by, movement_date, created_at`.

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
