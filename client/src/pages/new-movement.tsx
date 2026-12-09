import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, ClipboardList, Search } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Field, Input, Select, Textarea } from '@/components/ui/field'
import { Button } from '@/components/ui/button'
import { buttonClass } from '@/components/ui/button-styles'
import { Badge } from '@/components/ui/badge'
import { StatusBadge } from '@/components/domain/status-badge'
import { MovementPreview } from '@/features/movements/movement-preview'
import { MOVEMENT_META, getCategoryLabel } from '@/domain/catalog'
import {
  getDefaultWarehouse,
  getStatus,
  getStockAt,
  getStockTotal,
  isCriticalStock,
} from '@/domain/selectors'
import { isIncoming, localDateKey, movementDelta } from '@/domain/movements'
import { formatQuantity, formatSignedQuantity } from '@/domain/units'
import { useInventoryStore } from '@/store/useInventoryStore'
import { useToastStore } from '@/store/useToastStore'
import { cn } from '@/lib/cn'
import { MOVEMENT_TYPES, type MovementType } from '@/domain/types'

function normalizeType(value: string | null): MovementType {
  if (value === 'entrada') return 'ingreso'
  if (value === 'ajuste') return 'ajuste_positivo'
  return MOVEMENT_TYPES.includes(value as MovementType) ? (value as MovementType) : 'ingreso'
}

const TYPE_HINTS: Record<MovementType, string> = {
  ingreso: 'Suma existencias',
  salida: 'Resta existencias',
  ajuste_positivo: 'Corrige el conteo hacia arriba',
  ajuste_negativo: 'Corrige el conteo hacia abajo',
}

export function NewMovementPage() {
  const data = useInventoryStore((state) => state.data)
  const createMovement = useInventoryStore((state) => state.createMovement)
  const pushToast = useToastStore((state) => state.push)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [type, setType] = useState<MovementType>(() => normalizeType(searchParams.get('tipo')))
  const [productQuery, setProductQuery] = useState(searchParams.get('producto') ?? '')
  const [selectedId, setSelectedId] = useState('')
  const [quantity, setQuantity] = useState('')
  const [movementDate, setMovementDate] = useState(() => localDateKey())
  const [warehouseId, setWarehouseId] = useState(() => getDefaultWarehouse(data))
  const [unitCost, setUnitCost] = useState('')
  const [referenceType, setReferenceType] = useState('')
  const [observations, setObservations] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(!searchParams.get('producto'))

  const product = useMemo(
    () => data.products.find((item) => item.id === selectedId) ?? null,
    [data.products, selectedId],
  )

  // Precarga el producto cuando se llega desde inventario o el kardex.
  /* oxlint-disable react/set-state-in-effect */
  useEffect(() => {
    if (!searchParams.get('producto')) return
    const sku = searchParams.get('producto')!.toLowerCase()
    const match = data.products.find((item) => item.sku.toLowerCase() === sku)
    if (match) {
      setSelectedId(match.id)
      setProductQuery(`${match.sku} · ${match.name}`)
      setPickerOpen(false)
    }
  }, [data.products, searchParams])
  /* oxlint-enable react/set-state-in-effect */

  // Si el snapshot real reemplaza los IDs del seed, corrige el almacén elegido.
  /* oxlint-disable react/set-state-in-effect */
  useEffect(() => {
    if (
      data.warehouses.length > 0 &&
      !data.warehouses.some((warehouse) => warehouse.id === warehouseId)
    ) {
      setWarehouseId(getDefaultWarehouse(data))
    }
  }, [data, warehouseId])
  /* oxlint-enable react/set-state-in-effect */

  const matches = useMemo(() => {
    const term = productQuery.trim().toLowerCase()
    if (!term) return data.products.filter((item) => item.active).slice(0, 8)
    return data.products
      .filter(
        (item) =>
          item.active &&
          (item.sku.toLowerCase().includes(term) ||
            item.name.toLowerCase().includes(term) ||
            (item.barcode ?? '').includes(term)),
      )
      .slice(0, 8)
  }, [data.products, productQuery])

  const currentTotal = product ? getStockTotal(data.stock, product.id) : 0
  const currentAtWarehouse = product
    ? getStockAt(data.stock, product.id, warehouseId)
    : 0
  const parsedQuantity = Number(quantity)
  const validQuantity = Number.isFinite(parsedQuantity) && parsedQuantity > 0
  const delta = validQuantity ? movementDelta(type, parsedQuantity) : 0
  const projected = currentTotal + delta
  const statusBefore = product ? getStatus(currentTotal, product.minStock) : 'normal'
  const statusAfter =
    product && projected >= 0 ? getStatus(projected, product.minStock) : statusBefore
  const insufficient = Boolean(product) && projected < 0
  const acceptsUnitCost = isIncoming(type)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (isSubmitting) return
    setError(null)
    if (!product) {
      setError('Selecciona un producto válido del catálogo.')
      return
    }
    if (!validQuantity) {
      setError('Captura una cantidad mayor que cero.')
      return
    }
    if (!movementDate) {
      setError('Selecciona la fecha del movimiento.')
      return
    }
    if (!warehouseId) {
      setError('Selecciona el almacén.')
      return
    }
    const reference = referenceType.trim()
    if (reference && Number(reference) <= 0) {
      setError('La referencia debe ser un número positivo.')
      return
    }
    const parsedUnitCost = unitCost.trim() === '' ? undefined : Number(unitCost)
    if (acceptsUnitCost && parsedUnitCost !== undefined && (!Number.isFinite(parsedUnitCost) || parsedUnitCost < 0)) {
      setError('El costo unitario no puede ser negativo.')
      return
    }

    setIsSubmitting(true)
    try {
      const result = await createMovement({
        productId: product.id,
        type,
        quantity: parsedQuantity,
        movementDate,
        warehouseId,
        unitCost: acceptsUnitCost ? parsedUnitCost : undefined,
        referenceType: reference || undefined,
        observations: observations.trim() || undefined,
      })
      if (!result.ok) {
        setError(result.error.message)
        return
      }
      pushToast(
        `${MOVEMENT_META[type].label} registrado: ${formatSignedQuantity(delta, product.unit)} de ${product.sku}. Nuevo saldo: ${formatQuantity(result.data.stock, product.unit)}.`,
      )
      navigate(`/productos/${product.sku}`)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/movimientos"
          className="inline-flex items-center gap-2 text-sm text-on-surface-variant hover:text-on-surface"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Volver al historial
        </Link>
        <Badge tone="primary" dot>
          Movimiento inmediato
        </Badge>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <Card className="flex flex-col gap-5 lg:col-span-2">
          <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
            <div className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-primary" aria-hidden />
              <h2 className="text-lg font-semibold text-on-surface">Datos del movimiento</h2>
            </div>

            <fieldset className="flex flex-col gap-2">
              <legend className="text-sm font-medium text-on-surface">Tipo de movimiento</legend>
              <div
                className="grid grid-cols-2 gap-2 sm:grid-cols-4"
                role="group"
                aria-label="Tipo de movimiento"
              >
                {MOVEMENT_TYPES.map((option) => {
                  const active = option === type
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setType(option)}
                      className={cn(
                        'flex flex-col items-start gap-1 rounded-lg border px-3 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                        active
                          ? 'border-primary bg-primary-soft text-primary'
                          : 'border-outline-variant bg-surface-low text-on-surface-variant hover:bg-surface-container',
                      )}
                    >
                      <span className="text-sm font-semibold">{MOVEMENT_META[option].label}</span>
                      <span className="text-[11px] leading-tight">{TYPE_HINTS[option]}</span>
                    </button>
                  )
                })}
              </div>
            </fieldset>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="producto-search" className="text-sm font-medium text-on-surface">
                Producto <span className="text-error">*</span>
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-outline"
                  aria-hidden
                />
                <input
                  id="producto-search"
                  type="search"
                  value={productQuery}
                  onChange={(event) => {
                    setProductQuery(event.target.value)
                    setPickerOpen(true)
                    setSelectedId('')
                  }}
                  onFocus={() => setPickerOpen(true)}
                  placeholder="Buscar por SKU, nombre o código de barras..."
                  autoComplete="off"
                  role="combobox"
                  aria-autocomplete="list"
                  aria-haspopup="listbox"
                  aria-expanded={pickerOpen}
                  aria-controls="producto-resultados"
                  className="h-10 w-full rounded-lg border border-outline-variant bg-surface-low pl-9 pr-3 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                {pickerOpen ? (
                  <ul
                    id="producto-resultados"
                    role="listbox"
                    aria-label="Resultados de productos"
                    className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-outline-variant bg-surface-lowest py-1 shadow-xl"
                  >
                    {matches.length === 0 ? (
                      <li className="px-3 py-3 text-sm text-on-surface-variant">Sin resultados.</li>
                    ) : (
                      matches.map((item) => (
                        <li key={item.id} role="option" aria-selected={item.id === selectedId}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedId(item.id)
                              setProductQuery(`${item.sku} · ${item.name}`)
                              setPickerOpen(false)
                            }}
                            className="flex w-full flex-col gap-0.5 px-3 py-2 text-left hover:bg-surface-low focus-visible:bg-surface-low focus-visible:outline-none"
                          >
                            <span className="text-sm font-medium text-on-surface">{item.name}</span>
                            <span className="font-mono text-xs text-on-surface-variant">
                              {item.sku} ·{' '}
                              {formatQuantity(getStockTotal(data.stock, item.id), item.unit)} en
                              existencia
                            </span>
                          </button>
                        </li>
                      ))
                    )}
                  </ul>
                ) : null}
              </div>
              {product ? (
                <div className="mt-1 flex flex-wrap items-center gap-2 rounded-lg border border-outline-variant/60 bg-surface-low px-3 py-2">
                  <span className="font-mono text-xs text-on-surface-variant">{product.sku}</span>
                  <span className="text-sm text-on-surface">{product.name}</span>
                  <Badge tone="neutral">
                    {getCategoryLabel(data.categories, product.categoryId)}
                  </Badge>
                  <StatusBadge
                    status={statusBefore}
                    critical={isCriticalStock(currentTotal, product.minStock)}
                  />
                </div>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Almacén" htmlFor="almacen" required>
                <Select
                  id="almacen"
                  value={warehouseId}
                  onChange={(event) => setWarehouseId(event.target.value)}
                >
                  {data.warehouses.map((warehouse) => (
                    <option key={warehouse.id} value={warehouse.id}>
                      {warehouse.name}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Cantidad" htmlFor="cantidad" required>
                <div className="flex items-center gap-2">
                  <Input
                    id="cantidad"
                    type="number"
                    inputMode="decimal"
                    min={1}
                    step="any"
                    value={quantity}
                    onChange={(event) => setQuantity(event.target.value)}
                    placeholder="Ej. 10"
                    aria-describedby="cantidad-ayuda"
                  />
                  {product ? (
                    <span className="shrink-0 text-xs text-on-surface-variant">{product.unit}</span>
                  ) : null}
                </div>
                <p id="cantidad-ayuda" className="sr-only">
                  Cantidad positiva en la unidad del producto.
                </p>
                {product ? (
                  <p className="text-xs text-on-surface-variant">
                    En este almacén: {formatQuantity(currentAtWarehouse, product.unit)}
                  </p>
                ) : null}
              </Field>

              <Field label="Fecha del movimiento" htmlFor="fecha" required>
                <Input
                  id="fecha"
                  type="date"
                  max={localDateKey()}
                  value={movementDate}
                  onChange={(event) => setMovementDate(event.target.value)}
                />
              </Field>

              {acceptsUnitCost ? (
                <Field
                  label="Costo unitario"
                  htmlFor="costo-unitario"
                  hint="Opcional; solo capturas de ingreso."
                >
                  <Input
                    id="costo-unitario"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="0.01"
                    value={unitCost}
                    onChange={(event) => setUnitCost(event.target.value)}
                    placeholder="0.00"
                  />
                </Field>
              ) : null}

              <Field
                label="Referencia"
                htmlFor="referencia"
                hint="Número de factura, remisión o ticket relacionado."
              >
                <Input
                  id="referencia"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={referenceType}
                  onChange={(event) =>
                    setReferenceType(event.target.value.replace(/\D/g, ''))
                  }
                  placeholder="Ej. 4412"
                />
              </Field>

              <Field label="Observaciones" htmlFor="observaciones">
                <Textarea
                  id="observaciones"
                  value={observations}
                  onChange={(event) => setObservations(event.target.value)}
                  placeholder="Observaciones opcionales del movimiento"
                />
              </Field>
            </div>

            {error ? (
              <p
                role="alert"
                className="rounded-lg border border-error/30 bg-error-container px-4 py-3 text-sm text-on-error-container"
              >
                {error}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-outline-variant/60 pt-4">
              <Link to="/movimientos" className={buttonClass('secondary', 'md')}>
                Cancelar
              </Link>
              <Button type="submit" disabled={Boolean(insufficient) || isSubmitting}>
                <CheckCircle2 className="h-4 w-4" aria-hidden />
                {isSubmitting ? 'Guardando…' : 'Guardar movimiento'}
              </Button>
            </div>
          </form>
        </Card>

        <MovementPreview
          product={product}
          currentTotal={currentTotal}
          validQuantity={validQuantity}
          delta={delta}
          projected={projected}
          statusBefore={statusBefore}
          statusAfter={statusAfter}
          insufficient={insufficient}
        />
      </div>
    </div>
  )
}
