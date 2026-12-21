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
  return <FirstLoad />
}

/** The outline of a page while the settings arrive, which on a sleeping host can take a while. */
function FirstLoad() {
  return (
    <div role="status" aria-label="Loading" className="min-h-dvh">
      <div aria-hidden="true" className="animate-pulse">
        <div className="frame flex h-18 items-center gap-4 border-b">
          <div className="size-11 bg-line/70" />
          <div className="h-4 w-28 bg-line/70" />
          <div className="ml-auto h-11 w-24 bg-line/70" />
        </div>
        <div className="frame pt-10">
          <div className="mx-auto h-16 max-w-3xl bg-line/70 md:h-24" />
          <div className="mx-auto mt-10 aspect-[3/2] max-w-5xl bg-line/50" />
        </div>
      </div>
    </div>
  )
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
