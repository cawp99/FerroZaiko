import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { z } from 'zod'
import { Modal } from '@/components/ui/modal'
import { Field, Input, Select } from '@/components/ui/field'
import { Button } from '@/components/ui/button'
import { UNIT_OPTIONS, getCategoryGroups } from '@/domain/catalog'
import { useInventoryStore } from '@/store/useInventoryStore'
import { useToastStore } from '@/store/useToastStore'
import type { Product, ProductInput, Unit } from '@/domain/types'

const productSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(3, 'El SKU debe tener al menos 3 caracteres.')
    .regex(/^[A-Za-z0-9-]+$/, 'Usa letras, números y guiones.'),
  name: z.string().trim().min(3, 'El nombre debe tener al menos 3 caracteres.'),
  categoryId: z.string().min(1, 'Selecciona un grupo.'),
  unit: z.enum(['pieza', 'caja', 'bulto', 'tramo', 'cubeta', 'metro']),
  minStock: z.number().int().min(0, 'El mínimo no puede ser negativo.'),
  price: z.number().min(0, 'El precio no puede ser negativo.').optional(),
  barcode: z
    .string()
    .trim()
    .regex(/^\d*$/, 'El código de barras solo admite números.')
    .optional(),
})

type FormValues = z.infer<typeof productSchema>

function emptyValues(categoryId: string): FormValues {
  return {
    sku: '',
    name: '',
    categoryId,
    unit: 'pieza',
    minStock: 0,
    price: undefined,
    barcode: '',
  }
}

interface ProductFormProps {
  open: boolean
  product: Product | null
  onClose: () => void
}

export function ProductForm({ open, product, onClose }: ProductFormProps) {
  const data = useInventoryStore((state) => state.data)
  const saveProduct = useInventoryStore((state) => state.saveProduct)
  const pushToast = useToastStore((state) => state.push)

  const initial = useMemo<FormValues>(() => {
    if (!product) return emptyValues(data.categories[0]?.id ?? '')
    return {
      sku: product.sku,
      name: product.name,
      categoryId: product.categoryId,
      unit: product.unit,
      minStock: product.minStock,
      price: product.price,
      barcode: product.barcode ?? '',
    }
  }, [data.categories, product])

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={product ? 'Editar producto' : 'Nuevo producto'}
      description="Solo código, nombre, grupo, unidad y stock mínimo son obligatorios."
      size="lg"
    >
      {open ? (
        <ProductFormFields
          key={product?.id ?? 'new'}
          initial={initial}
          active={product?.active ?? true}
          isEditing={Boolean(product)}
          onCancel={onClose}
          onSubmit={async (values) => {
            const input: ProductInput = {
              sku: values.sku.trim().toUpperCase(),
              name: values.name.trim(),
              categoryId: values.categoryId,
              unit: values.unit,
              minStock: values.minStock,
              price: values.price,
              barcode: values.barcode?.trim() || undefined,
              active: product?.active ?? true,
            }
            const result = await saveProduct(input, product?.id)
            if (!result.ok) return result.error.message
            pushToast(product ? 'Producto actualizado.' : 'Producto creado.')
            onClose()
            return null
          }}
        />
      ) : null}
    </Modal>
  )
}

function ProductFormFields({
  initial,
  active,
  isEditing,
  onSubmit,
  onCancel,
}: {
  initial: FormValues
  active: boolean
  isEditing: boolean
  onSubmit: (values: FormValues) => Promise<string | null>
  onCancel: () => void
}) {
  const data = useInventoryStore((state) => state.data)
  const createCategory = useInventoryStore((state) => state.createCategory)
  const pushToast = useToastStore((state) => state.push)
  const [values, setValues] = useState<FormValues>(initial)
  const [errors, setErrors] = useState<Partial<Record<keyof FormValues, string>>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isCreatingCategory, setIsCreatingCategory] = useState(false)
  const [categoryName, setCategoryName] = useState('')
  const [categoryError, setCategoryError] = useState<string | null>(null)
  const [isSavingCategory, setIsSavingCategory] = useState(false)
  const [minStockText, setMinStockText] = useState(
    initial.minStock > 0 ? String(initial.minStock) : '',
  )

  const categoryGroups = useMemo(
    () => getCategoryGroups(data.categories),
    [data.categories],
  )

  const update = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }))
    setErrors((current) => ({ ...current, [key]: undefined }))
  }

  const optionalNumber = (text: string) => (text === '' ? undefined : Number(text))
  const requiredNumber = (text: string) => (text === '' ? 0 : Number(text))

  const cancelCategory = () => {
    setIsCreatingCategory(false)
    setCategoryName('')
    setCategoryError(null)
  }

  const saveCategory = async () => {
    if (isSavingCategory) return
    const name = categoryName.trim()
    if (!name) {
      setCategoryError('Escribe un nombre para la categoría.')
      return
    }

    setCategoryError(null)
    setIsSavingCategory(true)
    try {
      const result = await createCategory(name)
      if (!result.ok) {
        setCategoryError(result.error.message)
        return
      }
      update('categoryId', result.data.id)
      setCategoryName('')
      setIsCreatingCategory(false)
      pushToast('Categoría creada.')
    } finally {
      setIsSavingCategory(false)
    }
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (isSubmitting) return
    setFormError(null)
    const parsed = productSchema.safeParse(values)
    if (!parsed.success) {
      const fieldErrors: Partial<Record<keyof FormValues, string>> = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path[0]
        if (typeof key === 'string' && !fieldErrors[key as keyof FormValues]) {
          fieldErrors[key as keyof FormValues] = issue.message
        }
      }
      setErrors(fieldErrors)
      setFormError('Revisa los campos marcados.')
      return
    }

    setIsSubmitting(true)
    try {
      const result = await onSubmit(parsed.data)
      if (result) setFormError(result)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="SKU / Código" htmlFor="sku" required error={errors.sku}>
          <Input
            id="sku"
            value={values.sku}
            onChange={(event) => update('sku', event.target.value)}
            placeholder="Ej. FER-1200"
            disabled={isEditing}
          />
        </Field>
        <Field label="Nombre" htmlFor="name" required error={errors.name}>
          <Input
            id="name"
            value={values.name}
            onChange={(event) => update('name', event.target.value)}
            placeholder='Ej. Taladro Percutor 1/2"'
          />
        </Field>
        <Field label="Grupo / Categoría" htmlFor="categoryId" required>
          <div className="flex flex-col gap-2">
            <div className="flex items-start gap-2">
              <Select
                id="categoryId"
                value={values.categoryId}
                onChange={(event) => update('categoryId', event.target.value)}
                className="flex-1"
              >
                {categoryGroups.map(({ parent, children }) =>
                  children.length > 0 ? (
                    <optgroup key={parent.id} label={parent.name}>
                      <option value={parent.id}>{parent.name} (general)</option>
                      {children.map((child) => (
                        <option key={child.id} value={child.id}>
                          {child.name}
                        </option>
                      ))}
                    </optgroup>
                  ) : (
                    <option key={parent.id} value={parent.id}>
                      {parent.name}
                    </option>
                  ),
                )}
              </Select>
              <Button
                type="button"
                variant="secondary"
                className="shrink-0"
                onClick={() => {
                  setIsCreatingCategory((current) => !current)
                  setCategoryError(null)
                }}
                aria-expanded={isCreatingCategory}
                aria-controls="nueva-categoria-panel"
              >
                <Plus className="h-4 w-4" aria-hidden />
                Nueva categoría
              </Button>
            </div>

            {isCreatingCategory ? (
              <div
                id="nueva-categoria-panel"
                className="flex flex-col gap-3 rounded-lg border border-outline-variant/60 bg-surface-low p-3"
              >
                <label htmlFor="nueva-categoria" className="text-sm font-medium text-on-surface">
                  Nombre de la nueva categoría
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    id="nueva-categoria"
                    value={categoryName}
                    onChange={(event) => {
                      setCategoryName(event.target.value)
                      setCategoryError(null)
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        void saveCategory()
                      }
                    }}
                    placeholder="Ej. Jardinería"
                    disabled={isSavingCategory}
                    autoFocus
                  />
                  <Button
                    type="button"
                    onClick={() => void saveCategory()}
                    disabled={isSavingCategory}
                  >
                    {isSavingCategory ? 'Creando…' : 'Crear'}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={cancelCategory}
                    disabled={isSavingCategory}
                  >
                    Descartar
                  </Button>
                </div>
                {categoryError ? (
                  <p role="alert" className="text-xs text-error">
                    {categoryError}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </Field>
        <Field label="Unidad de medida" htmlFor="unit" required>
          <Select
            id="unit"
            value={values.unit}
            onChange={(event) => update('unit', event.target.value as Unit)}
          >
            {UNIT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Stock mínimo" htmlFor="minStock" required error={errors.minStock}>
          <Input
            id="minStock"
            type="number"
            min={0}
            step="1"
            value={minStockText}
            onChange={(event) => {
              const text = event.target.value
              setMinStockText(text)
              update('minStock', Math.round(requiredNumber(text)))
            }}
            placeholder="0"
          />
        </Field>
        <Field label="Precio de venta" htmlFor="price" error={errors.price} hint="Opcional">
          <Input
            id="price"
            type="number"
            min={0}
            step="0.01"
            value={values.price ?? ''}
            onChange={(event) => update('price', optionalNumber(event.target.value))}
            placeholder="0.00"
          />
        </Field>
        <Field
          label="Código de barras"
          htmlFor="barcode"
          hint="Opcional; solo números, se usa para búsquedas."
        >
          <Input
            id="barcode"
            inputMode="numeric"
            pattern="[0-9]*"
            value={values.barcode ?? ''}
            onChange={(event) => update('barcode', event.target.value.replace(/\D/g, ''))}
            placeholder="7501234567890"
          />
        </Field>
        <Field label="Estado" htmlFor="estado" hint="Puedes activarlo o desactivarlo después.">
          <Input id="estado" value={active ? 'Activo' : 'Inactivo'} readOnly disabled />
        </Field>
      </div>

      <p className="rounded-lg bg-surface-low px-3 py-2 text-xs text-on-surface-variant">
        La unidad define cómo se capturan y muestran las existencias. Al crear el producto, su
        balance inicial queda en cero en el almacén principal.
      </p>

      {formError ? (
        <p
          role="alert"
          className="rounded-lg border border-error/30 bg-error-container px-4 py-3 text-sm text-on-error-container"
        >
          {formError}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-outline-variant/60 pt-4">
        <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Guardando…' : isEditing ? 'Guardar cambios' : 'Crear producto'}
        </Button>
      </div>
    </form>
  )
}
