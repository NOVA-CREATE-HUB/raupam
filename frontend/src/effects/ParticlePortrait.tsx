import { useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { useSettings } from '../lib/settings'

interface Props {
  /** A picture with a transparent background. */
  src: string
  alt: string
  className?: string
  /** Width over height, to keep the space before the picture has loaded. */
  aspect?: number
}

/** The artwork's figures drawn in moving points. */
export function ParticlePortrait({ src, alt, className = '', aspect = 960 / 756 }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const { features } = useSettings().settings
  const [unreadable, setUnreadable] = useState('')
  const plain = !features.particles || unreadable === src
  const still = useReducedMotion()

  useEffect(() => {
    if (plain) return
    let stop: (() => void) | undefined
    let live = true
    const image = new Image()
    if (!src.startsWith('/')) image.crossOrigin = 'anonymous'
    image.src = src
    Promise.all([import('./ParticlePortraitScene'), image.decode()])
      .then(([{ createPortrait }]) => {
        if (live && canvas.current) stop = createPortrait(canvas.current, image, Boolean(still))
      })
      // The picture itself is shown if its pixels cannot be read.
      .catch(() => live && setUnreadable(src))
    return () => {
      live = false
      stop?.()
    }
  }, [src, still, plain])

  const style = { aspectRatio: aspect }
  if (plain) return <img src={src} alt={alt} className={`object-contain ${className}`} style={style} />
  return <canvas ref={canvas} role="img" aria-label={alt} className={`block ${className}`} style={style} />
}
