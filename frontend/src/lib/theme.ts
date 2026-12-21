import { useSyncExternalStore } from 'react'

const root = document.documentElement
const listeners = new Set<() => void>()

const isDark = () => root.classList.contains('dark')

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The first theme is set by public/theme.js, before React loads. */
export function useTheme() {
  const dark = useSyncExternalStore(subscribe, isDark)
  const toggle = () => {
    root.classList.toggle('dark', !dark)
    localStorage.setItem('raupam-theme', dark ? 'light' : 'dark')
    listeners.forEach((listener) => listener())
  }
  return { dark, toggle }
}
