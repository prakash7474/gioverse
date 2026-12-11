import { useCallback, useEffect, useSyncExternalStore } from 'react'
import type { ThemeMode } from '@/types'

const STORAGE_KEY = 'gioverse.theme'

let theme: ThemeMode | undefined
const listeners = new Set<() => void>()

function readStoredTheme(): ThemeMode {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored === 'light' || stored === 'dark') return stored
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function getTheme(): ThemeMode {
  theme ??= readStoredTheme()
  return theme
}

function applyTheme(value: ThemeMode) {
  const root = document.documentElement
  root.classList.toggle('dark', value === 'dark')
  root.style.colorScheme = value
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function setThemeValue(value: ThemeMode) {
  theme = value
  localStorage.setItem(STORAGE_KEY, value)
  applyTheme(value)
  for (const listener of listeners) listener()
}

/**
 * Theme state shared across every component through a small external store,
 * so the topbar toggle and the settings screen always agree.
 */
export function useTheme() {
  const value = useSyncExternalStore(subscribe, getTheme)

  useEffect(() => {
    applyTheme(value)
  }, [value])

  const setTheme = useCallback((next: ThemeMode) => setThemeValue(next), [])
  const toggleTheme = useCallback(
    () => setThemeValue(getTheme() === 'dark' ? 'light' : 'dark'),
    [],
  )

  return { theme: value, setTheme, toggleTheme }
}
