import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'

interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  variant?: 'center' | 'drawer'
  size?: 'sm' | 'md' | 'lg'
}

const SIZES = {
  sm: 'max-w-md',
  md: 'max-w-2xl',
  lg: 'max-w-4xl',
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  variant = 'center',
  size = 'md',
}: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const handleCancel = (event: Event) => {
      event.preventDefault()
      onClose()
    }
    dialog.addEventListener('cancel', handleCancel)
    return () => dialog.removeEventListener('cancel', handleCancel)
  }, [onClose])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      className={cn(
        'backdrop:bg-black/50 text-on-surface',
        variant === 'center'
          ? cn(
              'm-auto w-[calc(100%-2rem)] rounded-2xl border border-outline-variant/60 bg-surface-lowest p-0 shadow-xl animate-panel-in',
              SIZES[size],
            )
          : 'fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-dvh w-full max-w-lg rounded-none border-l border-outline-variant/60 bg-surface-lowest p-0 shadow-2xl animate-drawer-in',
      )}
    >
      <div className={cn('flex flex-col', variant === 'drawer' ? 'h-full' : 'max-h-[85vh]')}>
        <header className="flex items-start justify-between gap-4 border-b border-outline-variant/60 px-6 py-5">
          <div className="flex flex-col gap-1">
            <h2 id={titleId} className="text-xl font-semibold text-on-surface">
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className="text-sm text-on-surface-variant">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-outline-variant bg-surface-lowest text-on-surface-variant transition-colors hover:bg-surface-low hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </header>
        <div className="scrollbar-thin flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer ? (
          <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-outline-variant/60 px-6 py-4">
            {footer}
          </footer>
        ) : null}
      </div>
    </dialog>
  )
}
