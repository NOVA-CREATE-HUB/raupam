import { animate, useInView, useMotionValue, useMotionValueEvent, useSpring } from 'framer-motion'
import { useStill } from '../lib/motion'
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'

interface Props {
  /** The unfinished picture. An empty string shows `after` as a plain image. */
  before: string
  after: string
  alt: string
  beforeLabel: string
  afterLabel: string
  className?: string
  beforeSrcSet?: string
  afterSrcSet?: string
  sizes?: string
  /** Pixel size of the images; only the ratio matters. It holds the space while they load. */
  width?: number
  height?: number
}

/** The picture opens part painted, so that colour is there from the first moment, and paints itself to the end. */
const START = 46
const REST = 100
/** How long to wait for the sketch before showing the finished picture without the opening. */
const PATIENCE = 2500

/** Two images of the same size, one over the other. Drag anywhere to uncover the finished one. */
export function BeforeAfter({ before, after, alt, beforeLabel, afterLabel, className = '', beforeSrcSet, afterSrcSet, sizes, width = 1600, height = 1097 }: Props) {
  const [sketchFailed, setSketchFailed] = useState(false)
  const shape = { aspectRatio: `${width} / ${height}` }

  if (!before || sketchFailed) {
    return (
      <div className={className}>
        <img src={after} srcSet={afterSrcSet} sizes={sizes} alt={alt} width={width} height={height} style={shape} fetchPriority="high" className="block w-full object-cover" />
      </div>
    )
  }
  return (
    <Comparison
      {...{ before, after, alt, beforeLabel, afterLabel, className, beforeSrcSet, afterSrcSet, sizes, width, height }}
      onSketchError={() => setSketchFailed(true)}
    />
  )
}

function Comparison({ before, after, alt, beforeLabel, afterLabel, className, beforeSrcSet, afterSrcSet, sizes, width = 1600, height = 1097, onSketchError }: Props & { onSketchError: () => void }) {
  const reduced = useStill()
  const stage = useRef<HTMLDivElement>(null)
  const range = useRef<HTMLInputElement>(null)
  const touched = useRef(false)
  const press = useRef<{ x: number; dragging: boolean } | null>(null)
  const seen = useInView(stage, { once: true, amount: 0.3 })
  const [sketch, setSketch] = useState<'waiting' | 'ready' | 'late'>('waiting')
  const [painted, setPainted] = useState(false)

  // `goal` is where the divider was asked to go; `at` follows it with some weight.
  const goal = useMotionValue(reduced ? REST : START)
  const at = useSpring(goal, { stiffness: 190, damping: 30, mass: 1.1 })
  const glide = useRef<ReturnType<typeof animate> | null>(null)

  useMotionValueEvent(at, 'change', (value) => stage.current?.style.setProperty('--at', `${value}%`))
  useMotionValueEvent(goal, 'change', (value) => {
    if (!range.current) return
    range.current.value = String(value)
    range.current.setAttribute('aria-valuetext', valueText(value, afterLabel))
  })

  const glideTo = (value: number, duration: number) => {
    glide.current?.stop()
    if (reduced) at.jump(value)
    glide.current = animate(goal, value, { duration: reduced ? 0 : duration, ease: [0.6, 0, 0.2, 1] })
  }

  const moveTo = (value: number) => {
    touched.current = true
    glide.current?.stop()
    const next = Math.min(100, Math.max(0, value))
    goal.set(next)
    if (reduced) at.jump(next)
  }

  useEffect(() => {
    if (sketch !== 'waiting') return
    const timer = setTimeout(() => setSketch('late'), PATIENCE)
    return () => clearTimeout(timer)
  }, [sketch])

  useEffect(() => {
    if (sketch === 'late' && !touched.current) {
      goal.jump(REST)
      at.jump(REST)
    }
  }, [sketch, goal, at])

  useEffect(() => {
    if (sketch !== 'ready' || !painted || !seen || reduced || touched.current) return
    const timer = setTimeout(() => {
      if (touched.current) return
      glide.current = animate(goal, REST, { duration: 2, ease: [0.6, 0, 0.2, 1] })
    }, 300)
    return () => {
      clearTimeout(timer)
      glide.current?.stop()
    }
  }, [sketch, painted, seen, reduced, goal])

  const follow = (event: PointerEvent) => {
    const box = stage.current!.getBoundingClientRect()
    moveTo(((event.clientX - box.left) / box.width) * 100)
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    const mouse = event.pointerType === 'mouse'
    press.current = { x: event.clientX, dragging: mouse }
    event.currentTarget.setPointerCapture(event.pointerId)
    if (mouse) follow(event)
  }

  // A finger may be starting to scroll the page, so it has to move sideways first.
  const onPointerMove = (event: PointerEvent) => {
    if (!press.current) return
    if (Math.abs(event.clientX - press.current.x) > 6) press.current.dragging = true
    if (press.current.dragging) follow(event)
  }

  const onPointerUp = (event: PointerEvent) => {
    if (press.current && !press.current.dragging) follow(event)
    press.current = null
  }

  const shape: CSSProperties = { aspectRatio: `${width} / ${height}` }
  const picture = 'absolute inset-0 size-full object-cover'
  const label = 'group min-h-11 min-w-0 text-left text-sm text-ink wrap-anywhere last:text-right'
  const underline = 'border-b border-transparent pb-1 transition-colors duration-300 group-hover:border-accent'

  return (
    <div className={className}>
      <div
        ref={stage}
        style={{ ...shape, '--at': `${reduced ? REST : START}%` } as CSSProperties}
        className="relative cursor-ew-resize touch-pan-y select-none overflow-hidden bg-line"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (press.current = null)}
      >
        <img
          ref={(img) => {
            if (img?.complete && img.naturalWidth) setPainted(true)
          }}
          src={after}
          srcSet={afterSrcSet}
          sizes={sizes}
          alt={alt}
          width={width}
          height={height}
          draggable={false}
          fetchPriority="high"
          onLoad={() => setPainted(true)}
          // Hidden until the sketch is there to cover it, so the ending is not shown first.
          className={`${picture} ${sketch === 'waiting' ? 'opacity-0' : ''}`}
        />
        <img
          ref={(img) => {
            if (img?.complete && img.naturalWidth) setSketch('ready')
          }}
          src={before}
          srcSet={beforeSrcSet}
          sizes={sizes}
          alt=""
          width={width}
          height={height}
          draggable={false}
          fetchPriority="high"
          onLoad={() => setSketch('ready')}
          onError={onSketchError}
          className={`${picture} [clip-path:inset(0_0_0_var(--at))]`}
        />
        <input
          ref={range}
          type="range"
          min={0}
          max={100}
          step={2}
          defaultValue={reduced ? REST : START}
          aria-label={`${beforeLabel} to ${afterLabel.toLowerCase()}`}
          aria-valuetext={valueText(reduced ? REST : START, afterLabel)}
          onChange={(event) => moveTo(Number(event.target.value))}
          className="peer pointer-events-none absolute inset-0 size-full opacity-0"
        />
        <div aria-hidden="true" className="group/handle pointer-events-none absolute inset-0 translate-x-(--at) peer-focus-visible:[&>span]:outline-2">
          <i className="absolute inset-y-0 -left-px w-px bg-bg dark:bg-ink" />
          {/* Sliding the plate back by its own share of the way keeps it inside the picture at both ends. */}
          <span className="absolute top-1/2 left-0 flex h-14 w-5 items-center justify-center gap-1 bg-bg outline-offset-3 outline-accent [transform:translate(calc(var(--at)*-1),-50%)] dark:bg-ink">
            <i className="h-5 w-px bg-ink dark:bg-bg" />
            <i className="h-5 w-px bg-ink dark:bg-bg" />
          </span>
        </div>
      </div>
      <div className="flex justify-between gap-6 pt-1">
        <button type="button" className={label} onClick={() => { touched.current = true; glideTo(100, 1.8) }}>
          <span className={underline}>{afterLabel}</span>
        </button>
        <button type="button" className={label} onClick={() => { touched.current = true; glideTo(0, 1.8) }}>
          <span className={underline}>{beforeLabel}</span>
        </button>
      </div>
    </div>
  )
}

const valueText = (value: number, afterLabel: string) => `${afterLabel}: ${Math.round(value)}% showing`
