import { useCallback, useEffect, useRef, useState } from 'react'
import { api, type ApiError } from './api'

interface State<T> {
  path: string | null
  data?: T
  error?: ApiError
}

/**
 * The last answer to each question a visitor's pages asked. A page that is returned to is drawn from it at
 * once, at its full height, while a fresh answer is fetched. Never used in the CMS, whose forms must not
 * start from something old.
 */
const answers = new Map<string, unknown>()
const isPublic = () => !/^\/(admin|preview)(\/|$)/.test(window.location.pathname)
const last = (path: string | null) => (path && isPublic() ? answers.get(path) : undefined)

/**
 * A visitor who comes back to an open public page sees what was published meanwhile. Focus and
 * visibility both fire on the way back, so a second call within a moment is ignored.
 */
const wakers = new Set<() => void>()
let woken = 0
function wake() {
  if (document.visibilityState !== 'visible' || !isPublic() || Date.now() - woken < 2000) return
  woken = Date.now()
  wakers.forEach((ask) => ask())
}
if (typeof window !== 'undefined') {
  window.addEventListener('focus', wake)
  document.addEventListener('visibilitychange', wake)
}

/** Loads a GET endpoint. Pass null to wait. `setData` allows optimistic changes. */
export function useApi<T>(path: string | null) {
  const [state, setState] = useState<State<T>>(() => ({ path, data: last(path) as T | undefined }))
  const [version, setVersion] = useState(0)
  // A quiet look keeps what is on screen unless something changed, and keeps it too if the look fails.
  const quiet = useRef(false)

  useEffect(() => {
    if (!path) return
    const ask = () => {
      quiet.current = true
      setVersion((v) => v + 1)
    }
    wakers.add(ask)
    return () => void wakers.delete(ask)
  }, [path])

  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    const softly = quiet.current
    quiet.current = false
    api
      .get<T>(path, controller.signal)
      .then((data) => {
        if (isPublic()) answers.set(path, data)
        setState((s) => (softly && s.path === path && JSON.stringify(s.data) === JSON.stringify(data) ? s : { path, data }))
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        setState((s) => {
          if (softly && s.path === path && s.data !== undefined) return s
          // An old answer is still worth reading when only the connection is gone.
          const data = error.status === 0 ? (last(path) as T | undefined) : undefined
          return data ? { path, data } : { path, error }
        })
      })
    return () => controller.abort()
  }, [path, version])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  const setData = useCallback(
    (change: (current: T) => T) => setState((s) => (s.data === undefined ? s : { ...s, data: change(s.data) })),
    [],
  )
  const current = state.path === path ? state : { path, data: last(path) as T | undefined }
  return {
    data: current.data as T | undefined,
    error: (current as State<T>).error as ApiError | undefined,
    loading: Boolean(path) && current.data === undefined && current.error === undefined,
    reload,
    setData,
  }
}
