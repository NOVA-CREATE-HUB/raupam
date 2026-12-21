import { motion } from 'framer-motion'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Strip } from '../../components/Cloth'
import { useStill } from '../../lib/motion'
import { useWords } from '../../lib/settings'
import type { PathwayOption } from './pathways'

const STRIPS = 8
/** Seconds. The cloth sets off first, and its picture follows it. */
const CLOTH = 1
const LAG = 0.34
const STEP = 0.055
/** Slow to leave and slow to arrive. */
const EASE = [0.7, 0, 0.25, 1] as const

/** Resolves once the browser could paint the picture without a pause, or could not load it at all. */
async function ready({ src, srcSet, sizes }: PathwayOption['picture']) {
  const image = new Image()
  image.sizes = sizes
  if (srcSet) image.srcset = srcSet
  image.src = src
  await image.decode().catch(() => undefined)
}

/**
 * The picture that goes with a pathway. When the pathway changes, its cloth slides across the old
 * picture strip by strip, up and down in turn, and the new picture follows the threads. A weave is
 * always finished before the next begins, and none begins before its picture is ready.
 * `near` moves in on it, away from its left edge, where the form is on a wide screen.
 */
export function PathwayScene({ option, near = false, className = '' }: { option: PathwayOption; near?: boolean; className?: string }) {
  const still = useStill()
  const words = useWords()
  const [settled, setSettled] = useState(option)
  const [next, setNext] = useState<PathwayOption | null>(null)
  const latest = useRef(option)

  useEffect(() => {
    latest.current = option
    if (still) {
      setNext(null)
      setSettled(option)
      return
    }
    if (next || option.key === settled.key) return
    let wanted = true
    // A moment's grace, so that running over the list does not set off every picture on the way.
    const timer = setTimeout(async () => {
      await ready(option.picture)
      if (wanted) setNext(option)
    }, 90)
    return () => {
      wanted = false
      clearTimeout(timer)
    }
    // The option is built anew on each render; only which one it is matters.
  }, [option.key, option.picture.src, still, next, settled.key])

  // A picture replaced in the CMS shows at once.
  const base = option.key === settled.key || still ? option : settled
  const { credit: baseCredit, alt: baseAlt, focus: baseFocus, near: _, ...under } = base.picture
  const top = next && next.key === option.key ? option : next
  const credit = top ? top.picture.credit : baseCredit

  return (
    <figure className={`overflow-hidden bg-surface ${className}`}>
      <div
        style={{ '--near': near ? option.picture.near : 1 } as CSSProperties}
        className="absolute inset-0 origin-[0%_40%] transition-transform duration-[1400ms] ease-[cubic-bezier(0.65,0,0.2,1)] lg:[transform:scale(var(--near))]"
      >
        <div className={`absolute inset-0 ${still ? '' : 'join-settle'}`}>
          <img {...under} alt={top ? '' : baseAlt} style={{ objectPosition: baseFocus }} className="absolute inset-0 size-full object-cover" />
          {top &&
            Array.from({ length: STRIPS }, (_, i) => (
              <Slat
                key={`${top.key}-${i}`}
                option={top}
                index={i}
                onDone={
                  i === STRIPS - 1
                    ? () => {
                        setSettled(top)
                        setNext(null)
                      }
                    : undefined
                }
              />
            ))}
        </div>
      </div>
      {credit && (
        <figcaption className="absolute right-0 bottom-0 max-w-full bg-black/70 px-3 py-1.5 text-xs text-white">{words('join.photo_credit', { credit })}</figcaption>
      )}
    </figure>
  )
}

/**
 * One strip of the weave. A window slides in while what it shows slides the other way, so the picture
 * itself stands still. Only transforms move, which the graphics card does without repainting.
 */
function Slat({ option, index, onDone }: { option: PathwayOption; index: number; onDone?: () => void }) {
  const from = index % 2 ? 101 : -101
  const slide = (start: number, delay: number) => ({
    initial: { transform: `translate3d(0, ${start}%, 0)` },
    animate: { transform: 'translate3d(0, 0%, 0)' },
    transition: { duration: CLOTH, ease: EASE, delay: delay + index * STEP },
  })
  const { credit: _, near: __, alt, focus, ...picture } = option.picture
  return (
    <div className="absolute inset-y-0 overflow-hidden" style={{ left: `${(index * 100) / STRIPS}%`, width: `calc(${100 / STRIPS}% + 1px)` }}>
      <motion.div className="absolute inset-0 will-change-transform" {...slide(from, 0)}>
        <Strip seed={option.position + 1} category={option.position} width="100%" height="100%" />
      </motion.div>
      <motion.div className="absolute inset-0 overflow-hidden will-change-transform" {...slide(from, LAG)} onAnimationComplete={onDone}>
        <motion.div className="absolute inset-0 will-change-transform" {...slide(-from, LAG)}>
          <div className="absolute inset-y-0" style={{ left: `calc(${index * -100}% + ${index}px)`, width: `calc(${STRIPS * 100}% - ${STRIPS}px)` }}>
            <img {...picture} alt={index === 0 ? alt : ''} style={{ objectPosition: focus }} className="absolute inset-0 size-full object-cover" />
          </div>
        </motion.div>
      </motion.div>
    </div>
  )
}

/** Fetches the other pictures once the page is quiet, so that a choice hardly ever waits for one. */
export function usePicturesReady(options: PathwayOption[]) {
  const sources = options.map(({ picture }) => picture.src).join('|')
  useEffect(() => {
    if (!window.matchMedia('(min-width: 64rem)').matches) return
    const timer = setTimeout(() => options.forEach(({ picture }) => void ready(picture)), 600)
    return () => clearTimeout(timer)
    // The addresses stand for the options, which are built anew on each render.
  }, [sources])
}
