import { useEffect, useRef, useState } from 'react'
import { api, ApiError } from '../../lib/api'
import { useToast } from '../../lib/toast'
import type { AdminSettings } from '../../lib/types'

interface Options<K extends keyof AdminSettings> {
  name: K
  /** The section as the page last received it. */
  value: AdminSettings[K]
  dirty: boolean
  /** Puts a stored version in the form in place of what is there. */
  load: (stored: AdminSettings[K]) => void
  /** Takes over what was just saved, but keeps anything typed while it was on its way. */
  adopt: (stored: AdminSettings[K]) => void
  /** Marks the fields the server refused, and says what is left to tell. */
  explain: (error: unknown) => string
  onSaved: (settings: AdminSettings) => void
}

/** Saves one section, and asks first when somebody else has changed it since this form loaded it. */
export function useSectionSave<K extends keyof AdminSettings>({ name, value, dirty, load, adopt, explain, onSaved }: Options<K>) {
  const toast = useToast()
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [problem, setProblem] = useState('')
  const [conflict, setConflict] = useState<AdminSettings[K]>()
  const loaded = useRef(value)

  // Saving another section also brings the newest version of this one. Unsaved work is never replaced by it.
  useEffect(() => {
    if (dirty || loaded.current === value) return
    loaded.current = value
    load(value)
  }, [value, dirty, load])

  const save = async (next: AdminSettings[K], replace = false) => {
    setState('saving')
    setProblem('')
    try {
      const all = await api.put<AdminSettings>('/site-settings', { key: name, value: next, ...(!replace && { previous: loaded.current }) })
      loaded.current = all[name]
      adopt(all[name])
      onSaved(all)
      setConflict(undefined)
      setState('saved')
    } catch (error) {
      setState('idle')
      if (error instanceof ApiError && error.status === 409) return setConflict(next)
      setConflict(undefined)
      setProblem(explain(error))
    }
  }

  const loadNewer = async () => {
    try {
      const all = await api.get<AdminSettings>('/admin/settings')
      loaded.current = all[name]
      load(all[name])
      onSaved(all)
      setConflict(undefined)
      toast('The newer version is loaded')
    } catch (error) {
      toast((error as Error).message, 'error')
    }
  }

  return {
    save,
    saving: state === 'saving',
    saved: state === 'saved',
    problem,
    setProblem,
    conflict: conflict && { loadNewer, replace: () => save(conflict, true), close: () => setConflict(undefined) },
  }
}
