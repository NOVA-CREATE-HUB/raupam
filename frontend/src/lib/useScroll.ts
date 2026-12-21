import { useEffect, useLayoutEffect, useRef } from 'react'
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

/** New pages start at the top or at the part named after the hash. Going back returns to where the visitor was. */
export function useScroll() {
  const { pathname, hash, key } = useLocation()
  const how = useNavigationType()
  const places = useRef(new Map<string, number>())
  const here = useRef(key)
  const first = useRef(true)

  useLayoutEffect(() => {
    here.current = key
  }, [key])

  useEffect(() => {
    // The browser only looks after reloads: it cannot know when a page has finished growing.
    history.scrollRestoration = 'manual'
    const leave = () => {
      history.scrollRestoration = 'auto'
    }
    const note = () => places.current.set(here.current, window.scrollY)
    window.addEventListener('scroll', note, { passive: true })
    window.addEventListener('pagehide', leave)
    return () => {
      window.removeEventListener('scroll', note)
      window.removeEventListener('pagehide', leave)
      leave()
    }
  }, [])

  useEffect(() => {
    const arriving = first.current
    first.current = false
    if (hash) {
      const id = decodeURIComponent(hash.slice(1))
      const place = places.current.get(key)
      if (how !== 'POP' || place === undefined)
        return keepTrying(() => {
          const target = document.getElementById(id)
          target?.scrollIntoView({ behavior: 'instant' })
          return Boolean(target)
        })
    }
    if (how === 'POP') {
      const place = places.current.get(key)
      if (arriving || place === undefined) return
      return keepTrying(() => {
        window.scrollTo({ top: place, behavior: 'instant' })
        return Math.abs(window.scrollY - place) < 2
      })
    }
    window.scrollTo({ top: 0, behavior: 'instant' })
    // Filters change only the query, and leave the page where it is.
  }, [pathname, hash])
}
