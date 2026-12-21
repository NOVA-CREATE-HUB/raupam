import { useReducedMotion } from 'framer-motion'
import { useSettings } from './settings'

/** True when the site keeps still: the visitor's device asks for less movement, or an admin switched animations off in the CMS. */
export function useStill() {
  const reduced = useReducedMotion()
  const { motion } = useSettings().settings.features
  return Boolean(reduced) || !motion
}
