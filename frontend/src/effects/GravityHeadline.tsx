import { useStill } from '../lib/motion'
import { useEffect, useRef, useState } from 'react'
import { useSettings, useWords } from '../lib/settings'
import type { createScene } from './GravityHeadlineScene'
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
  const { features } = useSettings().settings
  const reduced = useStill()
  const words = useWords()
  const still = reduced || !features.gravity

  useEffect(() => {
    const element = stage.current
    if (!element) return
    let live = true
    let stop = () => {}
    setDone(false)
    // Without the movement the lines are plain text, so there is nothing to load.
    if (still) return
    Promise.all([import('./GravityHeadlineScene'), fontReady(element)]).then(([{ createScene }]) => {
      if (!live) return
      element.querySelectorAll<HTMLElement>('[data-line]').forEach(kernLetters)
      const made = createScene(element, () => setDone(true))
      scene.current = made

      const seen = new IntersectionObserver(
        ([entry]) => {
          if (!entry) return
          made.show(entry.isIntersecting)
          // Early enough that nobody scrolls past before the answer comes up.
          const enough = entry.intersectionRatio >= 0.4 || entry.intersectionRect.height > innerHeight * 0.4
          if (enough && !made.started) made.play()
        },
        { threshold: [0, 0.2, 0.4, 0.6, 0.8, 1] },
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

  // Without movement the lines are simply set in place, one above the other.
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
        className={`mt-1 inline-flex min-h-11 items-center text-sm underline decoration-accent decoration-1 underline-offset-8 transition-[text-decoration-thickness] duration-300 hover:decoration-2 ${done ? '' : 'invisible'}`}
      >
        {words('missing.replay')}
      </button>
    </div>
  )
}
