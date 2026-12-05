import { cn } from '@/lib/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'ghost' | 'danger' | 'icon'
export type ButtonSize = 'sm' | 'md' | 'lg'

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-on-primary hover:bg-primary-container focus-visible:ring-primary shadow-sm',
  secondary:
    'bg-surface-low text-primary border border-outline-variant hover:bg-surface-container focus-visible:ring-primary',
  tertiary: 'text-primary hover:bg-primary-soft focus-visible:ring-primary',
  ghost:
    'text-on-surface-variant hover:bg-surface-container hover:text-on-surface focus-visible:ring-primary',
  danger: 'bg-error text-on-error hover:bg-error/90 focus-visible:ring-error shadow-sm',
  icon: 'bg-surface-lowest text-on-surface-variant border border-outline-variant hover:bg-surface-low hover:text-on-surface focus-visible:ring-primary',
}

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-11 px-5 text-sm gap-2',
}

export function buttonClass(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  className?: string,
): string {
  return cn(
    'inline-flex items-center justify-center rounded-lg font-sans font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:pointer-events-none disabled:opacity-50',
    variant === 'icon'
      ? 'h-10 w-10 shrink-0 rounded-lg focus-visible:ring-2 focus-visible:ring-offset-2'
      : SIZES[size],
    VARIANTS[variant],
    className,
  )
}
