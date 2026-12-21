import { motion, useReducedMotion, type Transition } from 'framer-motion'
import { useState } from 'react'

const SETTLE: Transition['ease'] = [0.22, 1, 0.36, 1]

/**
 * The supplied emblem, cut into the four layers that share one square canvas. On the first visit the
 * heart is woven from the bottom up, the two people step in from either side and the map rises behind
 * their hands, so that the picture comes together once and then holds still.
 */
const LAYERS = [
  {
    name: 'cloth',
    hidden: { clipPath: 'inset(100% 0% 0% 0%)' },
    shown: { clipPath: 'inset(0% 0% 0% 0%)', transition: { duration: 2.2, ease: SETTLE } },
  },
  {
    name: 'continent',
    hidden: { opacity: 0, y: '4%' },
    shown: { opacity: 1, y: '0%', transition: { duration: 1.4, delay: 1.1, ease: SETTLE } },
  },
  {
    name: 'figure-left',
    hidden: { opacity: 0, x: '-12%' },
    shown: { opacity: 1, x: '0%', transition: { x: { duration: 2.2, delay: 0.5, ease: SETTLE }, opacity: { duration: 0.5, delay: 0.5 } } },
  },
  {
    name: 'figure-right',
    hidden: { opacity: 0, x: '12%' },
    shown: { opacity: 1, x: '0%', transition: { x: { duration: 2.2, delay: 0.5, ease: SETTLE }, opacity: { duration: 0.5, delay: 0.5 } } },
  },
] as const

/** Once a visit: moving between sign in and the password pages shows the emblem already whole. */
let assembled = false

export function Emblem({ className = '' }: { className?: string }) {
  const still = useReducedMotion()
  const [animate] = useState(() => !assembled && !still)
  const [loaded, setLoaded] = useState(0)
  const ready = loaded >= LAYERS.length

  return (
    <div role="img" aria-label="Two people clasp hands in front of a map of Africa, inside a heart of woven cloth." className={`relative aspect-square ${className}`}>
      {LAYERS.map(({ name, hidden, shown }) => (
        <motion.img
          key={name}
          src={`/images/derived/layer-${name}.webp`}
          alt=""
          width={1000}
          height={1000}
          decoding="async"
          onLoad={() => setLoaded((count) => count + 1)}
          onError={() => setLoaded((count) => count + 1)}
          className="absolute inset-0 size-full select-none"
          draggable={false}
          variants={{ hidden, shown }}
          initial={animate ? 'hidden' : false}
          animate={!animate || ready ? 'shown' : 'hidden'}
          onAnimationComplete={() => {
            assembled = true
          }}
        />
      ))}
    </div>
  )
}
