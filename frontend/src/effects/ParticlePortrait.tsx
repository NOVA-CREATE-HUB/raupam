import { useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { createPortrait } from './ParticlePortraitScene'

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
  const [plain, setPlain] = useState(false)
  const still = useReducedMotion()

  useEffect(() => {
    let stop: (() => void) | undefined
    let live = true
    const image = new Image()
    if (new URL(src, location.href).origin !== location.origin) image.crossOrigin = 'anonymous'
    image.src = src
    image
      .decode()
      .then(() => {
        if (live && canvas.current) stop = createPortrait(canvas.current, image, Boolean(still))
      })
      // The picture itself is shown if its pixels cannot be read.
      .catch(() => live && setPlain(true))
    return () => {
      live = false
      stop?.()
    }
  }, [src, still])

  const style = { aspectRatio: aspect }
  if (plain) return <img src={src} alt={alt} className={`object-contain ${className}`} style={style} />
  return <canvas ref={canvas} role="img" aria-label={alt} className={`block ${className}`} style={style} />
}
