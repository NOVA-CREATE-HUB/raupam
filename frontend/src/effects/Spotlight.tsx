import { useInView } from 'framer-motion'
import { useStill } from '../lib/motion'
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { useSettings, useWords } from '../lib/settings'

interface Props {
  image: string
  alt: string
  /** Text on the dark wall beside the picture. The section is always dark, so the usual token classes work. */
  children?: ReactNode
  className?: string
  srcSet?: string
  sizes?: string
  /** Pixel size of the image; only the ratio matters. It holds the space while it loads. */
  width?: number
  height?: number
}

type Light = { x: number; y: number; r: number }

/** Seconds without a pointer before the lamp starts to wander again. */
const IDLE = 3
const STEP = 0.07

const clamp = (value: number) => Math.min(1, Math.max(0, value))

/** A slow path that keeps crossing the middle of the picture. */
const wander = (seconds: number) => ({
  x: 0.5 + 0.27 * Math.sin(seconds * 0.23),
  y: 0.44 + 0.2 * Math.sin(seconds * 0.37),
})

/** A dark room: the pointer carries a hard-edged light that reveals the image. Without the lamp, the lights are on. */
export function Spotlight({ children, className = '', ...picture }: Props) {
  const { spotlight } = useSettings().settings.features
  return (
    // `dark` switches the colour tokens inside, so the room is deep brown in both themes.
    <section className={`dark bg-surface text-ink ${children ? 'grid lg:grid-cols-[minmax(20rem,1fr)_minmax(0,2.2fr)]' : ''} ${className}`}>
      {children && <div className="flex min-w-0 flex-col justify-center px-[clamp(1.25rem,4.5vw,5rem)] py-14 lg:pr-12">{children}</div>}
      {spotlight ? <Lamp {...picture} /> : <Lit {...picture} />}
    </section>
  )
}

type Picture = Omit<Props, 'children' | 'className'>

const Lit = ({ image, alt, srcSet, sizes, width = 1600, height = 1097 }: Picture) => (
  <img src={image} srcSet={srcSet} sizes={sizes} alt={alt} width={width} height={height} loading="lazy" className="max-h-[88svh] w-full object-cover lg:h-full" style={{ aspectRatio: `${width} / ${height}` }} />
)

function Lamp({ image, alt, srcSet, sizes, width = 1600, height = 1097 }: Picture) {
  const reduced = useStill()
  const words = useWords()
  const hint = useId()
  const room = useRef<HTMLDivElement>(null)
  const lit = useRef<HTMLImageElement>(null)
  const inView = useInView(room)
  const [lightsOn, setLightsOn] = useState(reduced)

  // Positions are shares of the picture (0 to 1); the radius is a share of its width.
  const lamp = useRef<Light>({ ...wander(0), r: 0 })
  const aim = useRef({ ...wander(0), heldUntil: 0 })

  /** Radius that covers the whole picture from where the lamp is, or the size of the beam. */
  const radius = useCallback(() => {
    const box = room.current!
    if (!lightsOn) return Math.max(84, Math.min(240, box.clientWidth * 0.17)) / box.clientWidth
    const { x, y } = lamp.current
    const across = Math.max(x, 1 - x)
    const down = (Math.max(y, 1 - y) * box.clientHeight) / box.clientWidth
    return Math.hypot(across, down) + 0.01
  }, [lightsOn])

  const paint = useCallback(() => {
    if (!lit.current || !room.current) return
    const { x, y, r } = lamp.current
    const { clientWidth: w, clientHeight: h } = room.current
    lit.current.style.clipPath = `circle(${(r * w).toFixed(1)}px at ${(x * w).toFixed(1)}px ${(y * h).toFixed(1)}px)`
  }, [])

  const placeAtOnce = useCallback(() => {
    lamp.current = { x: aim.current.x, y: aim.current.y, r: radius() }
    lamp.current.r = radius()
    paint()
  }, [paint, radius])

  useEffect(() => {
    if (!reduced) return
    placeAtOnce()
    const observer = new ResizeObserver(placeAtOnce)
    observer.observe(room.current!)
    return () => observer.disconnect()
  }, [reduced, placeAtOnce])

  useEffect(() => {
    if (reduced || !inView) return
    let frame = 0
    let last = performance.now()
    let clock = 0
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const held = now < aim.current.heldUntil
      if (!held) {
        clock += dt
        Object.assign(aim.current, wander(clock))
      }
      // The lamp is heavy: it takes a moment to catch up with the hand, and longer to drift off again.
      const pull = 1 - Math.exp(-dt / (held ? 0.16 : 1.1))
      const l = lamp.current
      l.x += (aim.current.x - l.x) * pull
      l.y += (aim.current.y - l.y) * pull
      l.r += (radius() - l.r) * (1 - Math.exp(-dt / 0.45))
      paint()
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [reduced, inView, paint, radius])

  const point = (x: number, y: number) => {
    aim.current = { x: clamp(x), y: clamp(y), heldUntil: performance.now() + IDLE * 1000 }
    if (reduced) placeAtOnce()
  }

  const follow = ({ clientX, clientY }: { clientX: number; clientY: number }) => {
    const box = room.current!.getBoundingClientRect()
    point((clientX - box.left) / box.width, (clientY - box.top) / box.height)
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const move = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] }[event.key]
    if (!move) return
    event.preventDefault()
    // Start from the light itself, which may have wandered since the last key.
    const from = performance.now() < aim.current.heldUntil ? aim.current : lamp.current
    point(from.x + move[0]!, from.y + move[1]!)
  }

  const picture = { src: image, srcSet, sizes, width, height, draggable: false, loading: 'lazy' as const }
  const shape: CSSProperties = { aspectRatio: `${width} / ${height}` }

  return (
    <div>
      <div
        ref={room}
        role="group"
        aria-label={words('about.lamp_label')}
        aria-describedby={hint}
        tabIndex={0}
        style={shape}
        className="relative max-h-[88svh] w-full cursor-crosshair touch-pan-y select-none overflow-hidden focus-visible:outline-offset-[-6px]"
        onPointerMove={(event) => event.pointerType !== 'touch' && follow(event)}
        // Touch events keep coming while the page scrolls, pointer events do not.
        onTouchStart={(event) => follow(event.touches[0]!)}
        onTouchMove={(event) => follow(event.touches[0]!)}
        onKeyDown={onKeyDown}
      >
        <img {...picture} alt={alt} className="absolute inset-0 size-full object-cover opacity-10 grayscale" />
        <img {...picture} alt="" ref={lit} style={{ clipPath: 'circle(0)' }} className="absolute inset-0 size-full object-cover" />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-1 px-[clamp(1.25rem,4.5vw,5rem)] py-4 lg:px-8">
        <p id={hint} className="text-sm text-muted">
          <span className="pointer-coarse:hidden">{words('about.lamp_hint')}</span>
          <span className="hidden pointer-coarse:inline">{words('about.lamp_hint_touch')}</span>
        </p>
        <button type="button" onClick={() => setLightsOn(!lightsOn)} className="group min-h-11 text-sm font-semibold">
          <span className="border-b border-accent pb-1">{words(lightsOn ? 'about.lamp_off' : 'about.lamp_on')}</span>
        </button>
      </div>
    </div>
  )
}
