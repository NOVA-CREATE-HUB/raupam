import { useEffect, useRef, useState, type ReactNode } from 'react'

/**
 * Height of whatever covers the bottom of the layout viewport, usually the on-screen keyboard. Browsers
 * that shrink only the visual viewport leave a sticky bar under the keys without this.
 */
function useKeyboardInset() {
  const [inset, setInset] = useState(0)
  useEffect(() => {
    const view = window.visualViewport
    if (!view) return
    const measure = () => setInset(Math.max(0, Math.round(window.innerHeight - view.height - view.offsetTop)))
    measure()
    view.addEventListener('resize', measure)
    view.addEventListener('scroll', measure)
    return () => {
      view.removeEventListener('resize', measure)
      view.removeEventListener('scroll', measure)
    }
  }, [])
  return inset
}

/**
 * The main buttons of a sign-in screen, with any message about the whole form just above them. When the
 * form is taller than the screen, or the keyboard is open, they stay on view at the bottom edge.
 */
export function AuthActions({ message, children }: { message?: ReactNode; children: ReactNode }) {
  const inset = useKeyboardInset()
  const end = useRef<HTMLDivElement>(null)
  const [stuck, setStuck] = useState(false)

  useEffect(() => {
    const marker = end.current
    if (!marker) return
    // The marker sits where the bar would rest. While it is below the screen, the bar is floating.
    const watch = new IntersectionObserver(([entry]) => setStuck(!entry!.isIntersecting && entry!.boundingClientRect.top > 0))
    watch.observe(marker)
    return () => watch.disconnect()
  }, [])

  return (
    <>
      <div
        data-stuck={stuck || undefined}
        style={{ bottom: inset }}
        className="sticky z-10 border-t border-transparent bg-bg pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] transition-colors duration-300 data-stuck:border-line max-lg:mx-[calc(50%-50vw)] max-lg:px-[calc(50vw-50%)] lg:-mx-6 lg:px-6"
      >
        {message && <div className="[&>p]:mb-4">{message}</div>}
        {children}
      </div>
      <div ref={end} aria-hidden="true" />
    </>
  )
}
