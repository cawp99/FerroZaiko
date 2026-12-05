import { create } from 'zustand'

export type ToastTone = 'success' | 'error' | 'info'

export interface ToastMessage {
  id: string
  message: string
  tone: ToastTone
}

interface ToastState {
  toasts: ToastMessage[]
  push: (message: string, tone?: ToastTone) => void
  dismiss: (id: string) => void
}

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  push: (message, tone = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    set((state) => ({ toasts: [...state.toasts, { id, message, tone }] }))
  },
  dismiss: (id) => {
    set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }))
  },
}))
