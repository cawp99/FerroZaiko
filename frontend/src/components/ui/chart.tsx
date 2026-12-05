import { useMemo } from 'react'
import { cn } from '@/lib/cn'

export interface FlowDatum {
  key?: string
  label: string
  fullLabel?: string
  entradas: number
  salidas: number
}

/** Máximo de etiquetas visibles en el eje horizontal para evitar que se encimen. */
const MAX_AXIS_LABELS = 8

interface BarChartProps {
  data: FlowDatum[]
  title: string
  heightClassName?: string
}

function niceMax(value: number): number {
  if (value <= 0) return 10
  const magnitude = 10 ** Math.floor(Math.log10(value))
  const normalized = value / magnitude
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10
  return step * magnitude
}

export function BarChart({ data, title, heightClassName = 'h-56' }: BarChartProps) {
  const max = useMemo(
    () => niceMax(Math.max(1, ...data.flatMap((item) => [item.entradas, item.salidas]))),
    [data],
  )
  const ticks = [1, 0.75, 0.5, 0.25, 0]
  const labelStep = Math.max(1, Math.ceil(data.length / MAX_AXIS_LABELS))
  const groupGap = data.length > 31 ? 'gap-px' : data.length > 14 ? 'gap-1' : 'gap-2'
  const barGap = data.length > 31 ? 'gap-[1px]' : data.length > 14 ? 'gap-0.5' : 'gap-1'

  return (
    <div>
      <div className="flex gap-2" aria-hidden="true">
        <div className="flex w-10 flex-col justify-between pb-6 text-right">
          {ticks.map((tick) => (
            <span key={tick} className="font-mono text-[10px] tabular-nums text-outline">
              {Math.round(max * tick)}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className={cn('relative border-b border-outline-variant/60', heightClassName)}>
            {ticks.map((tick) => (
              <div
                key={tick}
                className="absolute inset-x-0 border-t border-outline-variant/30"
                style={{ bottom: `${tick * 100}%` }}
              />
            ))}
            <div className={cn('absolute inset-0 flex items-end px-1', groupGap)}>
              {data.map((item, index) => (
                <div
                  key={item.key ?? `${item.label}-${index}`}
                  className={cn('flex h-full min-w-0 flex-1 items-end justify-center', barGap)}
                >
                  <div
                    title={`${item.fullLabel ?? item.label}: ${item.entradas} entradas`}
                    className="max-w-3 min-w-0 flex-1 rounded-t-sm bg-primary transition-all duration-300"
                    style={{
                      height: `${Math.max(item.entradas > 0 ? 1 : 0, (item.entradas / max) * 100)}%`,
                    }}
                  />
                  <div
                    title={`${item.fullLabel ?? item.label}: ${item.salidas} salidas`}
                    className="max-w-3 min-w-0 flex-1 rounded-t-sm bg-secondary-container transition-all duration-300"
                    style={{
                      height: `${Math.max(item.salidas > 0 ? 1 : 0, (item.salidas / max) * 100)}%`,
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
          <div className="flex px-1 pt-2">
            {data.map((item, index) => {
              const showLabel = (data.length - 1 - index) % labelStep === 0
              return (
                <span
                  key={item.key ?? `${item.label}-${index}`}
                  className={cn(
                    'min-w-0 flex-1 whitespace-nowrap text-center font-mono text-[10px] text-on-surface-variant',
                    item.label === 'Hoy' ? 'font-semibold text-primary' : '',
                    !showLabel && 'invisible',
                  )}
                >
                  {item.label}
                </span>
              )
            })}
          </div>
        </div>
      </div>

      <table className="sr-only">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Periodo</th>
            <th scope="col">Entradas</th>
            <th scope="col">Salidas</th>
          </tr>
        </thead>
        <tbody>
          {data.map((item, index) => (
            <tr key={item.key ?? `${item.label}-${index}`}>
              <th scope="row">{item.fullLabel ?? item.label}</th>
              <td>{item.entradas}</td>
              <td>{item.salidas}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
