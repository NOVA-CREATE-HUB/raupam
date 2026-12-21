import { animate, useInView, useMotionValue, useMotionValueEvent, useScroll, useSpring } from 'framer-motion'
import { useStill } from '../lib/motion'
import { useCallback, useEffect, useRef, useState, type FocusEvent } from 'react'
import { useSettings, useWords } from '../lib/settings'
import { ClothSheet, ContinentSheet, FiguresSheet } from './ExplodedEmblemSheets'
import { nameStyle, PARTS, textStyle, type Part } from './ExplodedEmblemStill'

type Sheet = 'cloth' | 'continent' | 'figures'

/** Back to front. */
const SHEETS: Sheet[] = ['cloth', 'continent', 'figures']

/** Where each part is drawn. `spot` is the point a leader line touches, as a share of the sheet. */
const SPOTS: Record<Part, { sheet: Sheet; spot: [number, number] }> = {
  figures: { sheet: 'figures', spot: [0.13, 0.28] },
  cloth: { sheet: 'cloth', spot: [0.76, 0.2] },
  hands: { sheet: 'figures', spot: [0.497, 0.44] },
  continent: { sheet: 'continent', spot: [0.56, 0.4] },
}

/** Angles from which the parted sheets are seen, and the space between them as a share of a sheet. */
type View = { yaw: number; pitch: number; gap: number }
const WIDE: View = { yaw: -0.38, pitch: -0.5, gap: 0.48 }
const TALL: View = { yaw: -0.28, pitch: -0.8, gap: 0.62 }

/** The emblem fills this much of its square canvas from top to bottom. */
const ART_HEIGHT = 0.78

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}

/**
 * Where sheet `depth` (-1 back, 0, 1 front) sits when the emblem is `open`
 * (0 to 1): turned about both axes and seen without perspective, as in a
 * technical drawing. Straight lines stay parallel, so one flat matrix does it
 * and the leader lines can use the same numbers.
 */
function matrix(open: number, depth: number, view: View, width: number, height: number) {
  const turn = smooth(open / 0.7)
  const yaw = view.yaw * turn
  const pitch = view.pitch * turn
  const away = depth * view.gap * smooth((open - 0.12) / 0.88)

  const sheetOpen = Math.min(
    width / (Math.cos(view.yaw) + 2 * view.gap * Math.abs(Math.sin(view.yaw))),
    height / (ART_HEIGHT * Math.cos(view.pitch) + Math.abs(Math.sin(view.yaw) * Math.sin(view.pitch)) + 2 * view.gap * Math.abs(Math.cos(view.yaw) * Math.sin(view.pitch))),
  )
  const size = mix(Math.min(width, height / ART_HEIGHT) * 0.94, sheetOpen * 0.97, turn)
  return {
    size,
    a: Math.cos(yaw),
    b: Math.sin(yaw) * Math.sin(pitch),
    d: Math.cos(pitch),
    x: away * Math.sin(yaw) * size,
    y: -away * Math.cos(yaw) * Math.sin(pitch) * size,
  }
}

/** The emblem comes apart into its layers, each with a caption. */
export function ExplodedEmblem({ className = '' }: { className?: string }) {
  const reduced = useStill()
  const { brand } = useSettings().settings
  const words = useWords()
  const together = words('emblem.together')
  const apart = words('emblem.apart')
  const valueText = (value: number) => (value < 0.02 ? together : value > 0.98 ? apart : `${apart}: ${Math.round(value * 100)}%`)
  const root = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const range = useRef<HTMLInputElement>(null)
  const axes = useRef<SVGPathElement>(null)
  const sheets = useRef<Partial<Record<Sheet, HTMLDivElement | null>>>({})
  const captions = useRef<Partial<Record<Part, HTMLElement | null>>>({})
  const leaders = useRef<Partial<Record<Part, SVGGElement | null>>>({})
  const byHand = useRef(false)

  const [pinned, setPinned] = useState<Part | null>(null)
  const [pointed, setPointed] = useState<Part | null>(null)
  const active = pointed ?? pinned
  const activeSheet = active && SPOTS[active].sheet

  // `goal` is what was asked for; the sheets follow it as if they had weight.
  const goal = useMotionValue(reduced ? 1 : 0)
  const open = useSpring(goal, { stiffness: 42, damping: 17, mass: 1.4 })
  const { scrollYProgress } = useScroll({ target: stage, offset: ['start 0.75', 'center 0.5'] })
  const inView = useInView(stage)

  const draw = useCallback(() => {
    const board = root.current
    const plate = stage.current
    if (!board || !plate) return
    const now = open.get()
    const beside = board.clientWidth >= 896
    const view = plate.clientWidth > plate.clientHeight ? WIDE : TALL
    const width = plate.clientWidth
    const height = plate.clientHeight
    const left = plate.offsetLeft + width / 2
    const top = plate.offsetTop + height / 2
    const at = (sheet: Sheet, [u, v]: readonly [number, number]) => {
      const m = matrix(now, SHEETS.indexOf(sheet) - 1, view, width, height)
      const x = (u - 0.5) * m.size
      const y = (v - 0.5) * m.size
      return [left + m.a * x + m.x, top + m.b * x + m.d * y + m.y] as const
    }

    SHEETS.forEach((sheet, index) => {
      const el = sheets.current[sheet]
      if (!el) return
      const m = matrix(now, index - 1, view, width, height)
      const scale = m.size / el.offsetWidth
      el.style.transform = `translate(-50%, -50%) matrix(${m.a * scale}, ${m.b * scale}, 0, ${m.d * scale}, ${m.x}, ${m.y})`
      el.style.setProperty('--frame', String(smooth(now * 1.4)))
    })

    const corners = [[0, 0.09], [1, 0.09], [0, 0.91], [1, 0.91]] as const
    axes.current?.setAttribute('d', corners.map((corner) => `M${at('cloth', corner)}L${at('figures', corner)}`).join(''))
    axes.current?.setAttribute('opacity', String(smooth(now * 1.4)))

    for (const { id } of PARTS) {
      const { sheet, spot } = SPOTS[id]
      const caption = captions.current[id]
      const leader = leaders.current[id]
      if (!caption || !leader) continue
      const [x, y] = at(sheet, spot)
      leader.querySelector('circle')!.setAttribute('cx', String(x))
      leader.querySelector('circle')!.setAttribute('cy', String(y))
      const onLeft = caption.offsetLeft < plate.offsetLeft
      const fromX = onLeft ? caption.offsetLeft + caption.offsetWidth + 12 : caption.offsetLeft - 12
      const fromY = caption.offsetTop + 28
      // Level from the caption, then down or up to the spot at 45 degrees.
      const slope = Math.max(0, Math.min(Math.abs(y - fromY), Math.abs(x - fromX) - 16))
      const bend = onLeft ? x - slope : x + slope
      const d = beside ? `M${fromX} ${fromY}H${bend}L${x} ${y}` : ''
      leader.querySelectorAll('path').forEach((path) => path.setAttribute('d', d))
    }
  }, [open])

  useMotionValueEvent(open, 'change', draw)
  useMotionValueEvent(goal, 'change', (value) => {
    if (!range.current) return
    range.current.value = String(Math.round(value * 100))
    range.current.setAttribute('aria-valuetext', valueText(value))
  })
  useMotionValueEvent(scrollYProgress, 'change', (value) => {
    if (!byHand.current && !reduced) goal.set(value)
  })

  useEffect(() => {
    draw()
    const observer = new ResizeObserver(draw)
    observer.observe(root.current!)
    return () => observer.disconnect()
  }, [draw])

  // Once someone takes hold of it, scrolling lets go until they have moved on.
  useEffect(() => {
    if (!inView) byHand.current = false
  }, [inView])

  const set = (value: number, seconds = 0) => {
    byHand.current = true
    if (reduced) {
      goal.jump(value)
      open.jump(value)
      draw()
    } else {
      animate(goal, value, { duration: seconds, ease: [0.5, 0, 0.3, 1] })
    }
  }

  const pin = (id: Part) => {
    setPinned(pinned === id ? null : id)
    // On a phone the captions sit below the picture, which may have scrolled away.
    if (pinned !== id) stage.current?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' })
  }

  const onFocus = (event: FocusEvent, id: Part) => event.currentTarget.matches(':focus-visible') && setPointed(id)

  return (
    // The figures are nearly black, so the plate stays linen in the dark theme too.
    <div className={`@container bg-bg text-ink dark:bg-ink dark:text-bg ${className}`}>
      <div ref={root} className="relative grid gap-x-8 gap-y-6 px-5 py-8 @xl:px-10 @xl:py-12 @4xl:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_minmax(0,13rem)] @4xl:grid-rows-[auto_1fr_auto]">
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full text-gold">
          <path ref={axes} fill="none" stroke="currentColor" strokeDasharray="2 5" />
        </svg>

        <div
          ref={stage}
          role="img"
          aria-label={`The ${brand.name} emblem: two figures face each other and clasp hands in front of the African continent, inside a heart of woven cloth.`}
          className="relative aspect-[9/10] scroll-mt-20 @2xl:aspect-[6/5] @4xl:col-start-2 @4xl:row-span-2 @4xl:row-start-1"
        >
          {SHEETS.map((sheet) => (
            <div
              key={sheet}
              ref={(el) => {
                sheets.current[sheet] = el
              }}
              className={`absolute top-1/2 left-1/2 aspect-square w-full transition-opacity duration-500 will-change-transform ${activeSheet && activeSheet !== sheet ? 'opacity-15' : ''}`}
            >
              <i className="absolute inset-x-0 inset-y-[9%] border border-gold opacity-(--frame)" />
              {sheet === 'cloth' && <ClothSheet />}
              {sheet === 'continent' && <ContinentSheet />}
              {sheet === 'figures' && <FiguresSheet ringHands={active === 'hands'} />}
            </div>
          ))}
        </div>

        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full">
          {PARTS.map(({ id }) => (
            <g
              key={id}
              ref={(el) => {
                leaders.current[id] = el
              }}
              fill="none"
              className={`transition-opacity duration-500 ${active && active !== id ? 'opacity-0' : ''} ${active === id ? '' : 'max-[56rem]:opacity-0'}`}
            >
              {/* A linen edge keeps the hairline readable where it crosses the dark figures. */}
              <path className="stroke-bg dark:stroke-ink" strokeWidth="3" />
              <path className="stroke-ink dark:stroke-bg" />
              <circle r="4" className="fill-accent stroke-bg dark:stroke-ink" strokeWidth="1.5" />
            </g>
          ))}
        </svg>

        <div className="flex items-center gap-4 @4xl:col-start-2 @4xl:row-start-3 @4xl:mx-auto @4xl:w-full @4xl:max-w-md">
          <button type="button" className={end} onClick={() => set(0, 1.6)}>
            {together}
          </button>
          <input
            ref={range}
            type="range"
            min={0}
            max={100}
            step={4}
            defaultValue={reduced ? 100 : 0}
            aria-label={words('emblem.slider')}
            aria-valuetext={valueText(reduced ? 1 : 0)}
            onChange={(event) => set(Number(event.target.value) / 100)}
            className={slider}
          />
          <button type="button" className={end} onClick={() => set(1, 1.6)}>
            {apart}
          </button>
        </div>

        <ul className="grid gap-x-8 @xl:grid-cols-2 @4xl:contents">
          {PARTS.map(({ id, place }) => (
            <li
              key={id}
              ref={(el) => {
                captions.current[id] = el
              }}
              className={`border-t border-gold/60 @4xl:self-center @4xl:border-0 ${place}`}
            >
              <button
                type="button"
                aria-pressed={pinned === id}
                onClick={() => pin(id)}
                onPointerEnter={(event) => event.pointerType === 'mouse' && setPointed(id)}
                onPointerLeave={() => setPointed(null)}
                onFocus={(event) => onFocus(event, id)}
                onBlur={() => setPointed(null)}
                className="group block w-full py-3 text-left wrap-anywhere"
              >
                <span className={`${nameStyle} underline decoration-1 underline-offset-[0.3em] transition-colors duration-300 group-hover:decoration-accent ${pinned === id ? 'decoration-accent' : 'decoration-transparent'}`}>{words(`emblem.${id}_name`)}</span>
                {words(`emblem.${id}_text`) && <span className={textStyle}>{words(`emblem.${id}_text`)}</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

const end = 'min-h-11 max-w-[35%] wrap-anywhere border-b border-transparent text-sm font-semibold transition-colors duration-300 hover:border-accent'

/** A hairline rail with a flat plate, to match the one on the before and after picture. */
const slider = [
  'h-11 min-w-0 flex-1 cursor-pointer appearance-none bg-transparent',
  '[&::-webkit-slider-runnable-track]:h-px [&::-webkit-slider-runnable-track]:bg-ink dark:[&::-webkit-slider-runnable-track]:bg-bg',
  '[&::-moz-range-track]:h-px [&::-moz-range-track]:bg-ink dark:[&::-moz-range-track]:bg-bg',
  '[&::-webkit-slider-thumb]:-mt-3.5 [&::-webkit-slider-thumb]:h-7 [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:bg-button',
  '[&::-moz-range-thumb]:h-7 [&::-moz-range-thumb]:w-3 [&::-moz-range-thumb]:rounded-none [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-button',
].join(' ')
