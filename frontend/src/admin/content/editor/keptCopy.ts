import type { Values } from './values'

/** Unsaved text put aside when the session ends, and given back to the same person after signing in again. */
interface Kept {
  user_id: string
  /** Which saved version it was based on, so a newer one is not overwritten unnoticed. */
  updated_at: string | undefined
  values: Values
}

const keyFor = () => `raupam-unsaved:${window.location.pathname}`

export const keepCopy = (copy: Kept) => sessionStorage.setItem(keyFor(), JSON.stringify(copy))

export function keptCopy(user_id: string): Kept | undefined {
  try {
    const kept: Kept | null = JSON.parse(sessionStorage.getItem(keyFor()) ?? 'null')
    return kept?.user_id === user_id ? kept : undefined
  } catch {
    return undefined
  }
}

export const dropCopy = () => sessionStorage.removeItem(keyFor())
