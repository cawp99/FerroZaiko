import type { ComponentType, ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface KpiCardProps {
  label: string
  value: ReactNode
  hint?: ReactNode
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
  iconClassName?: string
  valueClassName?: string
  hintClassName?: string
}

export function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  iconClassName,
  valueClassName,
  hintClassName,
}: KpiCardProps) {
  return (
    <article className="flex h-full flex-col justify-between gap-4 rounded-xl bg-surface-lowest p-6">
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium text-on-surface-variant">{label}</h2>
        <Icon className={cn('h-5 w-5 text-primary', iconClassName)} aria-hidden />
      </header>
      <div className="flex flex-col gap-1">
        <p
          className={cn(
            'font-display text-3xl font-bold tabular-nums text-on-surface',
            valueClassName,
          )}
        >
          {value}
        </p>
        {hint ? (
          <p className={cn('text-xs tabular-nums text-on-surface-variant', hintClassName)}>
            {hint}
          </p>
        ) : null}
      </div>
    </article>
  )
}
