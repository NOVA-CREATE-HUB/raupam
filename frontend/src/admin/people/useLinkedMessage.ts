import { useCallback, useEffect, useState } from 'react'
import type { Submission } from '../../lib/types'
import { loadAll } from './data'

/** A link such as /admin/messages?id=… may point at a message on another page or in the archive. */
export function useLinkedMessage(id: string | null, needed: boolean) {
  const [state, setState] = useState<{ id: string; message?: Submission }>()

  useEffect(() => {
    if (!id || !needed) return
    const controller = new AbortController()
    const has = (items: Submission[]) => items.some((item) => item.id === id)
    const find = async (filters: Record<string, string>) =>
      (await loadAll<Submission>('/submissions', filters, controller.signal, has)).find((item) => item.id === id)
    const search = async () => {
      const message = (await find({})) ?? (await find({ status: 'archived' }))
      if (!controller.signal.aborted) setState({ id, message })
    }
    search().catch(() => {
      if (!controller.signal.aborted) setState({ id })
    })
    return () => controller.abort()
  }, [id, needed])

  const replace = useCallback(
    (next: Submission) => setState((current) => (current?.id === next.id ? { id: next.id, message: next } : current)),
    [],
  )
  const found = needed && state?.id === id ? state : undefined
  return { message: found?.message, missing: Boolean(found && !found.message), replace }
}
