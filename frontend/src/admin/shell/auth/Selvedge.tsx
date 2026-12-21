import { motion, useReducedMotion } from 'framer-motion'
import { useState } from 'react'
import { Strip } from '../../../components/Cloth'

let woven = false

/** One strip of kente down the edge of the artwork, woven from the top on the first visit. */
export function Selvedge({ className = '' }: { className?: string }) {
  const still = useReducedMotion()
  const [animate] = useState(() => !woven && !still)
  return (
    <motion.div
      aria-hidden="true"
      className={`overflow-hidden ${className}`}
      initial={animate ? { clipPath: 'inset(0% 0% 100% 0%)' } : false}
      animate={{ clipPath: 'inset(0% 0% 0% 0%)' }}
      transition={{ duration: 2.6, ease: [0.45, 0, 0.2, 1] }}
      onAnimationComplete={() => {
        woven = true
      }}
    >
      {/* A strip is drawn twenty times as long as it is wide; three end to end cover the tallest screens. */}
      {[0, 1, 2].map((i) => (
        <div key={i} className="aspect-[1/20]">
          <Strip seed={29} category={4} width="100%" height="100%" />
        </div>
      ))}
    </motion.div>
  )
}
