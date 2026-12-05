import { cn } from '@/lib/cn'

export interface ChipOption {
  value: string
  label: string
  count?: number
}

interface FilterChipsProps {
  options: ChipOption[]
  value: string
  onChange: (value: string) => void
  label: string
  className?: string
}

export function FilterChips({ options, value, onChange, label, className }: FilterChipsProps) {
  return (
    <div
      className={cn('flex flex-wrap items-center gap-2', className)}
      role="group"
      aria-label={label}
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
              active
                ? 'bg-primary text-on-primary'
                : 'bg-surface-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface',
            )}
          >
            {option.label}
            {typeof option.count === 'number' ? (
              <span
                className={cn(
                  'tabular-nums',
                  active ? 'text-on-primary/80' : 'text-on-surface-variant',
                )}
              >
                ({option.count})
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
