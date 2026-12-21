import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError } from '../../lib/api'
import type { Media } from '../../lib/types'
import { problemWith, type Kind } from './files'

export interface Upload {
  id: number
  file: File
  state: 'waiting' | 'sending' | 'done' | 'failed'
  problem?: string
  /** False when sending the same file again cannot help. */
  canRetry?: boolean
}

const AT_ONCE = 3
let nextId = 0

interface Options {
  kinds: Kind[]
  folder?: string
  /** Called for each file as it arrives, with the number of files chosen together. */
  onUploaded: (media: Media, together: number) => void
}

export function useUploads(options: Options) {
  const [uploads, setUploads] = useState<Upload[]>([])
  const latest = useRef(options)
  useEffect(() => {
    latest.current = options
  })
  // A file that arrives after its picker was closed is kept in the library, but no longer chosen.
  const open = useRef(false)
  useEffect(() => {
    open.current = true
    return () => {
      open.current = false
    }
  }, [])

  const change = (id: number, patch: Partial<Upload>) =>
    setUploads((all) => all.map((upload) => (upload.id === id ? { ...upload, ...patch } : upload)))

  const send = useCallback(async ({ id, file }: Upload, together: number) => {
    change(id, { state: 'sending', problem: undefined })
    const form = new FormData()
    // Text fields go first so the server has them before the file arrives.
    if (latest.current.folder) form.set('folder', latest.current.folder)
    form.set('file', file)
    try {
      const media = await api.upload<Media>('/media', form)
      change(id, { state: 'done' })
      if (open.current) latest.current.onUploaded(media, together)
    } catch (error) {
      change(id, { state: 'failed', problem: (error as Error).message, canRetry: !(error instanceof ApiError && error.status === 400) })
    }
  }, [])

  const add = useCallback(
    async (files: File[]) => {
      const added = files.map((file): Upload => {
        const problem = problemWith(file, latest.current.kinds)
        return { id: ++nextId, file, state: problem ? 'failed' : 'waiting', problem: problem ?? undefined }
      })
      setUploads((all) => [...all.filter((upload) => upload.state !== 'done'), ...added])
      const queue = added.filter((upload) => upload.state === 'waiting')
      const together = queue.length
      const worker = async () => {
        for (let next = queue.shift(); next; next = queue.shift()) await send(next, together)
      }
      await Promise.all(Array.from({ length: AT_ONCE }, worker))
    },
    [send],
  )

  const retry = (upload: Upload) => void send(upload, 1)
  const dismiss = (id: number) => setUploads((all) => all.filter((upload) => upload.id !== id))
  const clear = useCallback(() => setUploads([]), [])

  return { uploads, add, retry, dismiss, clear, busy: uploads.some(({ state }) => state === 'waiting' || state === 'sending') }
}

export type Uploads = ReturnType<typeof useUploads>
