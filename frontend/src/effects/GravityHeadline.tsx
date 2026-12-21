import { useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { createScene } from './GravityHeadlineScene'
import { fontReady, kernLetters, Letters } from './MagneticTypeLetters'

interface Props {
  fallen: string
  /** Lifts into place once `fallen` is on the floor. Without it, the letters stay down. */
  risen?: string
  as?: 'h1' | 'h2'
  className?: string
}

/** Letters fall and pile up, then a second line rises in their place. */
export function GravityHeadline({ fallen, risen, as: Tag = 'h2', className }: Props) {
  const stage = useRef<HTMLSpanElement>(null)
  const scene = useRef<ReturnType<typeof createScene>>(null)
  const [done, setDone] = useState(false)
  const still = useReducedMotion()

  useEffect(() => {
    const element = stage.current
    if (!element) return
    let live = true
    let stop = () => {}
    setDone(false)
    fontReady(element).then(() => {
      if (!live) return
      element.querySelectorAll<HTMLElement>('[data-line]').forEach(kernLetters)
      if (still) return
      const made = createScene(element, () => setDone(true))
      scene.current = made

      const seen = new IntersectionObserver(
        ([entry]) => {
          if (!entry) return
          made.show(entry.isIntersecting)
          // Starts when most of it can be seen, or as much as fits a small screen.
          const enough = entry.intersectionRatio >= 0.7 || entry.intersectionRect.height > innerHeight * 0.6
          if (enough && !made.started) made.play()
        },
        { threshold: [0, 0.25, 0.5, 0.7, 0.85, 1] },
      )
      seen.observe(element)

      let width = element.clientWidth
      const resized = new ResizeObserver(() => {
        if (element.clientWidth === width) return
        width = element.clientWidth
        if (made.started) made.settle()
      })
      resized.observe(element)
      stop = () => {
        seen.disconnect()
        resized.disconnect()
        made.destroy()
        scene.current = null
      }
    })
    return () => {
      live = false
      stop()
    }
  }, [fallen, risen, still])

  // With reduced motion the lines are simply set in place, one above the other.
  if (still) {
    return (
      <Tag className={className}>
        <span className={`block ${risen ? 'text-accent' : ''}`}>{fallen}</span>
        {risen && (
          <>
            {' '}
            <span className="block">{risen}</span>
          </>
        )}
      </Tag>
    )
  }

  return (
    <div>
      <Tag className={className}>
        <span className="sr-only">{risen ? `${fallen} ${risen}` : fallen}</span>
        <span
          ref={stage}
          aria-hidden="true"
          style={{ clipPath: 'inset(-1em -1em 0 -1em)' }}
          className={`relative grid touch-pan-y touch-pinch-zoom overflow-x-clip border-b border-gold select-none [-webkit-touch-callout:none] data-held:cursor-grabbing data-over:cursor-grab ${risen ? 'pb-[2.1em] sm:pb-[1.7em]' : 'pb-[1.1em]'} [&_[data-line=fallen]_[data-letter]]:[will-change:var(--moving)]`}
        >
          <span data-line="fallen" className={`col-start-1 row-start-1 ${risen ? 'text-accent' : ''}`}>
            <Letters text={fallen} />
          </span>
          {risen && (
            <span data-line="risen" className="invisible col-start-1 row-start-1">
              <Letters text={risen} />
            </span>
          )}
        </span>
      </Tag>
      <button
        type="button"
        onClick={() => scene.current?.replay()}
        className={`mt-1 inline-flex min-h-11 items-center text-sm text-muted underline decoration-line underline-offset-8 transition-colors duration-300 hover:text-ink hover:decoration-accent ${done ? '' : 'invisible'}`}
      >
        Play again
      </button>
    </div>
  )
}
