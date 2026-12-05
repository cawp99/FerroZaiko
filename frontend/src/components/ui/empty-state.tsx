import type { ComponentType, ReactNode } from 'react'

interface EmptyStateProps {
  icon?: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
  title: string
  description?: string
  action?: ReactNode
  compact?: boolean
}

export function EmptyState({ icon: Icon, title, description, action, compact }: EmptyStateProps) {
  return (
    <div
      className={
        compact
          ? 'flex flex-col items-center justify-center gap-2 px-6 py-10 text-center'
          : 'flex flex-col items-center justify-center gap-3 px-6 py-16 text-center'
      }
    >
      {Icon ? (
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-container text-on-surface-variant">
          <Icon className="h-6 w-6" aria-hidden />
        </span>
      ) : null}
      <h3 className="text-base font-semibold text-on-surface">{title}</h3>
      {description ? (
        <p className="max-w-sm text-sm text-on-surface-variant">{description}</p>
      ) : null}
      {action}
    </div>
  )
}
