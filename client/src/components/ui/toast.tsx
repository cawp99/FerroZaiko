import { useEffect } from 'react'
import { CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { useToastStore, type ToastMessage } from '@/store/useToastStore'
import { cn } from '@/lib/cn'

const TONES = {
  success: {
    container: 'border-success/30 bg-success-container text-on-success-container',
    icon: CheckCircle2,
  },
  error: {
    container: 'border-error/30 bg-error-container text-on-error-container',
    icon: XCircle,
  },
  info: {
    container: 'border-primary/30 bg-primary-soft text-on-surface',
    icon: Info,
  },
}

function ToastItem({ toast }: { toast: ToastMessage }) {
  const dismiss = useToastStore((state) => state.dismiss)
  const tone = TONES[toast.tone]
  const Icon = tone.icon

  useEffect(() => {
    const timer = window.setTimeout(() => dismiss(toast.id), 4500)
    return () => window.clearTimeout(timer)
  }, [dismiss, toast.id])

  return (
    <div
      role="status"
      className={cn(
        'flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg animate-toast-in',
        tone.container,
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <p className="flex-1">{toast.message}</p>
      <button
        type="button"
        onClick={() => dismiss(toast.id)}
        aria-label="Cerrar aviso"
        className="rounded p-0.5 opacity-70 transition-opacity hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current"
      >
        <X className="h-3.5 w-3.5" aria-hidden />
      </button>
    </div>
  )
}

export function ToastViewport() {
  const toasts = useToastStore((state) => state.toasts)
  if (toasts.length === 0) return null
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2">
      <div className="pointer-events-auto flex flex-col gap-2">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} />
        ))}
      </div>
    </div>
  )
}
