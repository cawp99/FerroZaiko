import { useState } from 'react'
import { Plus, Sparkles } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { StatusBadge } from '@/components/domain/status-badge'
import { MovementBadge } from '@/components/domain/movement-badge'
import { Field, Input, Select, Textarea } from '@/components/ui/field'
import { SearchInput } from '@/components/ui/search-input'
import { FilterChips } from '@/components/ui/filter-chips'
import { KpiCard } from '@/components/ui/kpi-card'
import { BarChart } from '@/components/ui/chart'
import { useToastStore } from '@/store/useToastStore'

const SWATCHES = [
  { name: 'Primary', token: '--color-primary', className: 'bg-primary text-on-primary' },
  {
    name: 'Primary soft',
    token: '--color-primary-soft',
    className: 'bg-primary-soft text-primary',
  },
  { name: 'Secondary', token: '--color-secondary', className: 'bg-secondary text-on-secondary' },
  {
    name: 'Secondary container',
    token: '--color-secondary-container',
    className: 'bg-secondary-container text-on-secondary-container',
  },
  { name: 'Success', token: '--color-success', className: 'bg-success text-white' },
  { name: 'Warning', token: '--color-warning', className: 'bg-warning text-white' },
  { name: 'Error', token: '--color-error', className: 'bg-error text-on-error' },
  {
    name: 'Surface low',
    token: '--color-surface-low',
    className: 'bg-surface-low text-on-surface border border-outline-variant',
  },
]

export function StyleguidePage() {
  const pushToast = useToastStore((state) => state.push)
  const [chip, setChip] = useState('all')

  return (
    <div className="flex flex-col gap-6">
      <Card className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Badge tone="primary" dot>
            Ferretería La Tuerca
          </Badge>
          <h2 className="font-display text-2xl font-bold text-on-surface">Sistema de diseño</h2>
          <p className="max-w-xl text-sm text-on-surface-variant">
            Tokens, tipografía y componentes base que dan forma a la aplicación. El tema claro y
            oscuro comparten la misma estructura semántica.
          </p>
        </div>
        <Button onClick={() => pushToast('Aviso de ejemplo generado desde el style guide.')}>
          <Sparkles className="h-4 w-4" aria-hidden />
          Probar notificación
        </Button>
      </Card>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Valorización"
          value="$482,950"
          hint="+4.2% vs mes anterior"
          icon={Sparkles}
        />
        <KpiCard
          label="Alertas"
          value="7 artículos"
          hint="3 críticas"
          icon={Sparkles}
          iconClassName="text-secondary"
        />
        <KpiCard label="Rotación" value="3.4×" hint="Anualizada" icon={Sparkles} />
        <KpiCard label="Cobertura" value="18 días" hint="Inventario disponible" icon={Sparkles} />
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <Card className="flex flex-col gap-5">
          <CardHeader title="Paleta semántica" description="Variables expuestas por tokens.css" />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {SWATCHES.map((swatch) => (
              <div
                key={swatch.name}
                className="flex items-center gap-3 rounded-lg border border-outline-variant/60 p-2"
              >
                <span
                  className={`flex h-12 w-12 items-center justify-center rounded-lg text-xs font-semibold ${swatch.className}`}
                >
                  Aa
                </span>
                <span className="flex flex-col">
                  <span className="text-sm font-medium text-on-surface">{swatch.name}</span>
                  <code className="font-mono text-[11px] text-on-surface-variant">
                    {swatch.token}
                  </code>
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="flex flex-col gap-5">
          <CardHeader
            title="Tipografía"
            description="Outfit para títulos, Geist para texto, Geist Mono para cifras"
          />
          <div className="flex flex-col gap-4">
            <div>
              <span className="text-xs text-on-surface-variant">Display / 30px</span>
              <p className="font-display text-3xl font-bold text-on-surface">
                Control de inventario
              </p>
            </div>
            <div>
              <span className="text-xs text-on-surface-variant">Heading / 20px</span>
              <p className="font-display text-xl font-semibold text-on-surface">
                Existencias por categoría
              </p>
            </div>
            <div>
              <span className="text-xs text-on-surface-variant">Body / 14px</span>
              <p className="text-sm text-on-surface">
                Cinco categorías, {`1,248`} SKUs y movimientos trazables en cada ubicación.
              </p>
            </div>
            <div>
              <span className="text-xs text-on-surface-variant">Mono / cifras</span>
              <p className="font-mono text-lg tabular-nums text-on-surface">
                $482,950.00 · 1,248 · 18.4%
              </p>
            </div>
          </div>
        </Card>
      </div>

      <Card className="flex flex-col gap-5">
        <CardHeader
          title="Botones"
          description="Variantes para acciones primarias, secundarias y destructivas"
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button>
            <Plus className="h-4 w-4" aria-hidden />
            Primario
          </Button>
          <Button variant="secondary">Secundario</Button>
          <Button variant="tertiary">Terciario</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Destructivo</Button>
          <Button variant="icon" aria-label="Icono de ejemplo">
            <Plus className="h-4 w-4" aria-hidden />
          </Button>
          <Button disabled>Deshabilitado</Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">Pequeño</Button>
          <Button size="md">Mediano</Button>
          <Button size="lg">Grande</Button>
        </div>
      </Card>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <Card className="flex flex-col gap-4">
          <CardHeader
            title="Estados y etiquetas"
            description="Semáforo de stock y tipos de movimiento"
          />
          <div className="flex flex-wrap gap-2">
            <StatusBadge status="normal" />
            <StatusBadge status="bajo" />
            <StatusBadge status="bajo" critical />
            <StatusBadge status="sin_stock" />
          </div>
          <div className="flex flex-wrap gap-2">
            <MovementBadge type="ingreso" />
            <MovementBadge type="salida" />
            <MovementBadge type="ajuste_positivo" />
            <MovementBadge type="ajuste_negativo" />
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="success" dot>
              Óptimo
            </Badge>
            <Badge tone="warning">Por reponer</Badge>
            <Badge tone="error">Crítico</Badge>
            <Badge tone="neutral">Neutral</Badge>
            <Badge tone="primary">Categoría</Badge>
            <Badge tone="secondary">Alerta</Badge>
          </div>
        </Card>

        <Card className="flex flex-col gap-4">
          <CardHeader
            title="Campos y controles"
            description="Formularios con foco visible y ayudas"
          />
          <Field label="Buscar producto" htmlFor="sg-search">
            <SearchInput
              id="sg-search"
              placeholder="SKU o nombre..."
              aria-label="Buscar producto de ejemplo"
            />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="SKU" htmlFor="sg-sku" hint="Identificador único del producto." required>
              <Input id="sg-sku" defaultValue="FER-1042" />
            </Field>
            <Field label="Unidad" htmlFor="sg-unit">
              <Select id="sg-unit" defaultValue="pieza">
                <option value="pieza">Pieza</option>
                <option value="caja">Caja</option>
                <option value="bulto">Bulto</option>
                <option value="tramo">Tramo</option>
                <option value="cubeta">Cubeta</option>
                <option value="metro">Metro</option>
              </Select>
            </Field>
          </div>
          <Field label="Observaciones" htmlFor="sg-note">
            <Textarea id="sg-note" placeholder="Notas del movimiento" />
          </Field>
          <FilterChips
            label="Filtro de ejemplo"
            value={chip}
            onChange={setChip}
            options={[
              { value: 'all', label: 'Todos', count: 1248 },
              { value: 'critico', label: 'Crítico', count: 2 },
              { value: 'bajo', label: 'Bajo', count: 4 },
              { value: 'optimo', label: 'Óptimo', count: 1242 },
            ]}
          />
        </Card>
      </div>

      <Card className="flex flex-col gap-4">
        <CardHeader
          title="Gráfica de flujo"
          description="Entradas vs. salidas con tabla accesible alternativa"
        />
        <BarChart
          title="Flujo de ejemplo"
          data={[
            { label: 'Lun', entradas: 42, salidas: 88 },
            { label: 'Mar', entradas: 55, salidas: 64 },
            { label: 'Mié', entradas: 38, salidas: 92 },
            { label: 'Jue', entradas: 64, salidas: 76 },
            { label: 'Vie', entradas: 48, salidas: 110 },
            { label: 'Sáb', entradas: 72, salidas: 134 },
            { label: 'Hoy', entradas: 60, salidas: 97 },
          ]}
        />
      </Card>
    </div>
  )
}
