import { useMemo, useState } from 'react'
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
  barcode: z.string().trim().optional(),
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
  const [values, setValues] = useState<FormValues>(initial)
  const [errors, setErrors] = useState<Partial<Record<keyof FormValues, string>>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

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
          <Select
            id="categoryId"
            value={values.categoryId}
            onChange={(event) => update('categoryId', event.target.value)}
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
            value={values.minStock}
            onChange={(event) => update('minStock', Math.round(requiredNumber(event.target.value)))}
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
        <Field label="Código de barras" htmlFor="barcode" hint="Opcional; se usa para búsquedas.">
          <Input
            id="barcode"
            value={values.barcode ?? ''}
            onChange={(event) => update('barcode', event.target.value)}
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
