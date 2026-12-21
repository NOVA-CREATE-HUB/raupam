import { animate, motion, useMotionValue, useTransform } from 'framer-motion'
import { useStill } from '../lib/motion'
import { useWords } from '../lib/settings'
import { useEffect, useRef, useState } from 'react'
import { Band, Cloth, Strip, type Thread } from '../components/Cloth'

const WIDE = 42 // a strip while there is plenty of room on the loom
const NARROW = 24 // the narrowest strip whose pattern still reads
const FEWEST = 8 // a loom with fewer slots than this looks like a ribbon
const PASSES = 14
const SECONDS = 6

const smooth = (t: number) => t * t * (3 - 2 * t)
/** Cloth grows in beats, one for each pass of the shuttle. */
const beaten = (progress: number) => {
  const pass = Math.min(Math.floor(progress * PASSES), PASSES - 1)
  return (pass + smooth(progress * PASSES - pass)) / PASSES
}
const percent = (n: number) => `${n * 100}%`

interface LoomProps {
  /** Woven before this visit. */
  threads: Thread[]
  /** Added during this visit, oldest first. The last one is woven as you watch. */
  added: Thread[]
  label: string
}

/** The cloth after a request is sent, with the visitor's own strip being woven into it. */
export function JoinLoom({ threads, added, label }: LoomProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const words = useWords()

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => entry && setWidth(entry.contentRect.width))
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])

  // There is always bare warp left for the next strip. Older strips make way when the loom is full.
  const spare = added.length + 2
  const slots = Math.max(6, Math.min(Math.max(threads.length + spare, FEWEST), Math.floor(width / NARROW)))
  const before = [...threads.slice(-Math.max(1, slots - spare)), ...added.slice(0, -1)]
  const newest = added.at(-1)
  const place = (slot: number) => ({ left: percent(slot / slots), width: percent(1 / slots) })
  const middle = (before.length + 0.5) / slots

  return (
    <div ref={ref}>
      {/* The loom is as wide as its cloth, and grows with it until it fills the column. */}
      <div style={slots * WIDE < width * 0.85 ? { maxWidth: slots * WIDE } : undefined}>
        <Band className="block" />
        <div role="img" aria-label={label} className="relative h-72 overflow-hidden bg-surface sm:h-96 lg:h-[min(30rem,58vh)]">
          {width > 0 && (
            <>
              <Cloth threads={before} capacity={slots} className="absolute inset-0" />
              {newest && <Weaving key={newest.seed} thread={newest} place={place(before.length)} />}
            </>
          )}
        </div>
        <Band className="block" />
        <div className="relative h-14" aria-hidden="true">
          {width > 0 && newest && (
            <div
              className="absolute top-0 flex flex-col text-sm transition-[left,right] duration-700"
              style={middle > 0.6 ? { right: percent(1 - middle), alignItems: 'flex-end' } : { left: percent(middle), alignItems: 'flex-start' }}
            >
              <span className="h-4 w-px bg-accent" />
              <span className="mt-1.5 font-semibold">{words('join.loom_done')}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/** One strip being woven from the top, with the reed beating it down and the shuttle passing through. */
function Weaving({ thread, place }: { thread: Thread; place: { left: string; width: string } }) {
  const still = useStill()
  const progress = useMotionValue(0)
  const [done, setDone] = useState(false)

  useEffect(() => {
    const controls = animate(progress, [0, 1], {
      duration: still ? 0 : SECONDS,
      delay: still ? 0 : 0.7,
      ease: 'linear',
      onComplete: () => setDone(true),
    })
    return () => controls.stop()
  }, [progress, still])

  const clipPath = useTransform(progress, (p) => `inset(0 0 ${100 - beaten(p) * 100}% 0)`)
  const fell = useTransform(progress, (p) => percent(beaten(p)))
  const lift = useTransform(progress, (p) => 4 + 12 * Math.abs(Math.sin(p * PASSES * Math.PI)))
  const shuttle = useTransform(progress, (p) => `${(0.5 - 0.5 * Math.cos(p * PASSES * Math.PI)) * 340 - 120}%`)

  return (
    <>
      <motion.div className="absolute inset-y-0" style={{ ...place, clipPath }}>
        <Strip {...thread} width="100%" height="100%" />
      </motion.div>
      {!done && !still && (
        <motion.div className="absolute inset-x-0" style={{ top: fell }}>
          <motion.span className="absolute inset-x-0 block h-px bg-ink" style={{ y: lift }} />
          <div className="absolute" style={place}>
            <motion.svg viewBox="0 0 36 8" className="absolute top-0 block w-full" style={{ x: shuttle }}>
              <path d="M0 4 8 0h20l8 4-8 4H8z" fill="var(--accent)" />
              <path d="M12 4h12" stroke="var(--gold)" />
            </motion.svg>
          </div>
        </motion.div>
      )}
    </>
  )
}
