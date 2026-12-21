import { createContext, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { fill } from '../../../backend/src/shared/fill'
import type { WordKey } from '../../../backend/src/shared/words'
import { ApiError } from './api'
import { applyTheme } from './theme'
import type { Settings } from './types'
import { useApi } from './useApi'

interface SettingsContext {
  settings: Settings
  /** Call after saving in the CMS so the open site shows the change at once. */
  replaceSettings: (next: Settings) => void
}

const Context = createContext<SettingsContext | null>(null)

export function SettingsProvider({ children }: { children: ReactNode }) {
  const { data, error, reload } = useApi<Settings>('/site-settings')
  const [saved, setSaved] = useState<Settings>()
  const settings = saved ?? data

  useLayoutEffect(() => {
    if (settings) applyTheme(settings)
  }, [settings])

  const value = useMemo(() => settings && { settings, replaceSettings: setSaved }, [settings])

  if (value) return <Context value={value}>{children}</Context>
  if (error) return <Unreachable error={error} retry={reload} />
  return <div className="min-h-dvh" aria-busy="true" />
}

function Unreachable({ error, retry }: { error: ApiError; retry: () => void }) {
  return (
    <main className="frame flex min-h-dvh flex-col items-start justify-center gap-6">
      <h1 className="text-5xl">The site is not answering.</h1>
      <p className="max-w-md text-muted">{error.message}</p>
      <button className="border border-ink px-6 py-3 text-sm font-semibold" onClick={retry}>
        Try again
      </button>
    </main>
  )
}

export function useSettings() {
  const context = useContext(Context)
  if (!context) throw new Error('useSettings needs a SettingsProvider')
  return context
}

/** The site's own wording, as saved in the CMS: `words('join.thanks', { name })`. Optional wording may be blank. */
export function useWords() {
  const { words } = useSettings().settings
  return (key: WordKey, values?: Record<string, string | number>) => fill(words[key], values)
}
