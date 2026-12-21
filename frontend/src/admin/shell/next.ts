/** Where to go after signing in. Anything but a CMS address on this site falls back to the dashboard. */
export function safeNext(value: string | null): string {
  if (!value) return '/admin'
  try {
    const { origin, pathname, search, hash } = new URL(value, location.origin)
    const allowed = origin === location.origin && /^\/(admin|preview)(\/|$)/.test(pathname) && !/^\/admin\/(login|forgot|reset)(\/|$)/.test(pathname)
    return allowed ? pathname + search + hash : '/admin'
  } catch {
    return '/admin'
  }
}
