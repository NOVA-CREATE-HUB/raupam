import { useCallback, useEffect, useState } from 'react'
import { api, type ApiError } from './api'

interface State<T> {
  path: string | null
  data?: T
  error?: ApiError
}

/** Loads a GET endpoint. Pass null to wait. `setData` allows optimistic changes. */
export function useApi<T>(path: string | null) {
  const [state, setState] = useState<State<T>>({ path })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    api
      .get<T>(path, controller.signal)
      .then((data) => setState({ path, data }))
      .catch((error) => {
        if (!controller.signal.aborted) setState({ path, error })
      })
    return () => controller.abort()
  }, [path, version])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  const setData = useCallback(
    (change: (current: T) => T) => setState((s) => (s.data === undefined ? s : { ...s, data: change(s.data) })),
    [],
  )
  const current = state.path === path ? state : { path }
  return {
    data: current.data as T | undefined,
    error: current.error as ApiError | undefined,
    loading: Boolean(path) && current.data === undefined && current.error === undefined,
    reload,
    setData,
  }
}
