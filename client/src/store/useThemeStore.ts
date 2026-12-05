import { create } from 'zustand'

type Theme = 'light' | 'dark'

interface ThemeState {
  theme: Theme
  initialized: boolean
  initialize: () => void
  toggle: () => void
  setTheme: (theme: Theme) => void
}

const STORAGE_KEY = 'ferreteria.theme'

function applyTheme(theme: Theme) {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle('dark', theme === 'dark')
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: 'light',
  initialized: false,

  initialize: () => {
    if (get().initialized) return
    const stored = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null
    const prefersDark =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches
    const theme: Theme =
      stored === 'dark' || stored === 'light' ? stored : prefersDark ? 'dark' : 'light'
    applyTheme(theme)
    set({ theme, initialized: true })
  },

  toggle: () => {
    const theme: Theme = get().theme === 'dark' ? 'light' : 'dark'
    if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEY, theme)
    applyTheme(theme)
    set({ theme })
  },

  setTheme: (theme) => {
    if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEY, theme)
    applyTheme(theme)
    set({ theme })
  },
}))
