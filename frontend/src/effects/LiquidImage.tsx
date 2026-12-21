import { useReducedMotion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { useSettings } from '../lib/settings'
import type { Ripple } from './LiquidImageRipple'

interface Props {
  src: string
  alt: string
  /** Sizes the picture. Add `object-cover` to crop it to its box, as on an img. */
  className?: string
  loading?: 'lazy' | 'eager'
}

/** Browsers drop old WebGL contexts when there are too many, so few are kept at once. */
const active: Ripple[] = []
const MOST = 3

/** An image that ripples like cloth under the pointer. */
export function LiquidImage({ src, alt, className = '', loading = 'lazy' }: Props) {
  const image = useRef<HTMLImageElement>(null)
  const { features } = useSettings().settings
  const reduced = useReducedMotion()
  const still = reduced || !features.liquid

  useEffect(() => {
    const shown = image.current
    if (!shown || still) return
    // In a gallery the picture sits inside a link or button; that is what gets focus.
    const target = shown.closest<HTMLElement>('a, button') ?? shown.parentElement!
    let ripple: Ripple | null = null
    let readable: HTMLImageElement | null | undefined
    let live = true
    let inside = false
    let before: { x: number; y: number } | null = null

    /** A copy whose pixels can be read, or null if the other site does not allow it. */
    const read = async () => {
      if (readable !== undefined) return readable
      if (new URL(shown.currentSrc || src, location.href).origin === location.origin) return (readable = shown)
      const copy = new Image()
      copy.crossOrigin = 'anonymous'
      copy.src = shown.currentSrc || src
      return (readable = await copy.decode().then(
        () => copy,
        () => null,
      ))
    }

    const start = async () => {
      inside = true
      if (ripple || !shown.complete || !shown.naturalWidth) return
      const [source, { createRipple }] = await Promise.all([read(), import('./LiquidImageRipple')])
      if (!source || !live || !inside || ripple) return
      const made = createRipple(source, shown, () => {
        active.splice(active.indexOf(made!), 1)
        ripple = null
      })
      if (!made) return void (readable = null)
      active.push(made)
      ripple = made
      if (active.length > MOST) active[0]!.stop()
    }

    const place = (event: PointerEvent) => {
      const box = shown.getBoundingClientRect()
      return { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height }
    }
    const enter = (event: PointerEvent) => {
      before = place(event)
      void start()
    }
    const move = (event: PointerEvent) => {
      const now = place(event)
      if (!ripple) void start()
      else if (before) ripple.stir(now.x, now.y, now.x - before.x, now.y - before.y)
      before = now
    }
    const leave = () => {
      inside = false
      before = null
      ripple?.leave()
    }
    const focus = async () => {
      if (!target.matches(':focus-visible')) return
      await start()
      // One slow wave across, so keyboard users see it too.
      ripple?.stir(0.4, 0.55, 0.045, -0.015)
      ripple?.leave()
    }

    target.addEventListener('pointerenter', enter)
    target.addEventListener('pointerdown', enter)
    target.addEventListener('pointermove', move)
    target.addEventListener('pointerleave', leave)
    target.addEventListener('pointercancel', leave)
    target.addEventListener('focus', focus)
    target.addEventListener('blur', leave)
    return () => {
      live = false
      target.removeEventListener('pointerenter', enter)
      target.removeEventListener('pointerdown', enter)
      target.removeEventListener('pointermove', move)
      target.removeEventListener('pointerleave', leave)
      target.removeEventListener('pointercancel', leave)
      target.removeEventListener('focus', focus)
      target.removeEventListener('blur', leave)
      ripple?.stop()
    }
  }, [src, still])

  return (
    <span className={`block ${className}`}>
      <span className="relative block size-full [object-fit:inherit] [object-position:inherit]">
        <img ref={image} src={src} alt={alt} loading={loading} draggable={false} className="block size-full [object-fit:inherit] [object-position:inherit]" />
      </span>
    </span>
  )
}
