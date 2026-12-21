import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { useStill } from '../lib/motion'
import { useSettings } from '../lib/settings'

/** The site's one entrance: a slow fade with a small rise, once. */
export function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const { reveal } = useSettings().settings.features
  const still = useStill()
  if (!reveal || still) return <div className={className}>{children}</div>
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -8% 0px' }}
      transition={{ duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}
