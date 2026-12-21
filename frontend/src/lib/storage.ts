/** Browsers can block storage, and then even reading it throws. What cannot be kept there lasts until the page closes. */
const memory = new Map<string, string>()

export function recall(key: string): string | null {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? null
  } catch {
    return memory.get(key) ?? null
  }
}

export function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    memory.set(key, value)
  }
}

export function forget(key: string) {
  memory.delete(key)
  try {
    localStorage.removeItem(key)
  } catch {
    // There was nothing to remove.
  }
}
