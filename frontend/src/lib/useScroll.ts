import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

/** How long a page may take to grow before its place is given up on. */
const PATIENCE = 3000

/** Calls `attempt` on every frame until it succeeds, time is up, or the visitor scrolls for themselves. */
export function keepTrying(attempt: () => boolean): () => void {
  const until = performance.now() + PATIENCE
  let frame = 0
  const stop = () => {
    cancelAnimationFrame(frame)
    for (const event of ['wheel', 'touchstart', 'keydown', 'pointerdown']) window.removeEventListener(event, stop)
  }
  const tick = () => {
    if (attempt() || performance.now() > until) return stop()
    frame = requestAnimationFrame(tick)
  }
  for (const event of ['wheel', 'touchstart', 'keydown', 'pointerdown']) window.addEventListener(event, stop, { passive: true })
  tick()
  return stop
}

/** The part of the page a hash names. A damaged one, such as "#50%", is taken as it is written. */
export function partOf(hash: string) {
  try {
    return decodeURIComponent(hash.slice(1))
  } catch {
    return hash.slice(1)
  }
}

const PLACES = 'raupam-places'

/** Where the visitor was on each page of this tab, kept through a reload. Browsers can block storage. */
function savedPlaces(): Map<string, number> {
  try {
    return new Map(JSON.parse(sessionStorage.getItem(PLACES) ?? '[]') as [string, number][])
  } catch {
    return new Map()
  }
}

/** Whether this load of the site is a reload, or a return from another site, rather than a first visit. */
const isReturn = () => (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type !== 'navigate'

/** New pages start at the top or at the part named after the hash. Going back or loading again returns to where the visitor was. */
export function useScroll() {
  const { pathname, search, hash, key } = useLocation()
  const how = useNavigationType()
  // Every first page of a visit has the same key, so the address is needed as well.
  const page = `${key} ${pathname}${search}${hash}`
  const [places] = useState(savedPlaces)
  const here = useRef(page)
  const last = useRef<{ pathname: string; search: string; key: string; page: string } | null>(null)

  useLayoutEffect(() => {
    here.current = page
  }, [page])

  useEffect(() => {
    // The browser would look for its place before a page has finished growing.
    history.scrollRestoration = 'manual'
    const note = () => places.set(here.current, window.scrollY)
    const leave = () => {
      try {
        sessionStorage.setItem(PLACES, JSON.stringify([...places].slice(-50)))
      } catch {
        // The page will open at its top.
      }
    }
    window.addEventListener('scroll', note, { passive: true })
    window.addEventListener('pagehide', leave)
    return () => {
      window.removeEventListener('scroll', note)
      window.removeEventListener('pagehide', leave)
    }
  }, [places])

  useEffect(() => {
    const from = last.current
    last.current = { pathname, search, key, page }
    // Filters and tabs replace only the query, and leave the page where it is.
    if (!hash && how === 'REPLACE' && from?.pathname === pathname && from.search !== search) {
      places.set(page, window.scrollY)
      return
    }
    const wentBack = how === 'POP' && (from && from.page !== page ? from.key !== key : isReturn())
    // A page that was never scrolled was left at its top.
    const place = places.get(page) ?? (hash ? undefined : 0)
    if (wentBack && place !== undefined) {
      return keepTrying(() => {
        window.scrollTo({ top: place, behavior: 'instant' })
        return Math.abs(window.scrollY - place) < 2
      })
    }
    if (hash) {
      const id = partOf(hash)
      return keepTrying(() => {
        const target = document.getElementById(id)
        target?.scrollIntoView({ behavior: 'instant' })
        return Boolean(target)
      })
    }
    // A link to the page that is already open leads back to its top. The key is new each time one is followed.
    if (how !== 'POP') window.scrollTo({ top: 0, behavior: 'instant' })
  }, [places, pathname, search, hash, key, how, page])
}
