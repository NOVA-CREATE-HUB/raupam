import { useStill } from '../lib/motion'
import { useWords } from '../lib/settings'
import { ChevronRight, Pause, Play } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flip } from './SplitFlapFlip'
import { charsFor, GAP, planBoard, type Board } from './SplitFlapLayout'

interface Props {
  lines: string[]
  className?: string
  /** Called with the line being shown, first of all with 0. */
  onIndex?: (index: number) => void
  /** Seconds each line stays up. */
  hold?: number
}

/** A departures-board headline that flips through its lines. */
export function SplitFlap({ lines: given, className = '', onIndex, hold = 6 }: Props) {
  // Parents often build the list anew on each render; only its content matters.
  const key = given.join('\n')
  const lines = useMemo(() => (key ? key.split('\n') : []), [key])
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [visible, setVisible] = useState(false)
  const still = useStill()
  const words = useWords()
  const shown = index < lines.length ? index : 0
  const many = lines.length > 1

  useLayoutEffect(() => {
    const element = box.current
    if (!element) return
    setWidth(Math.floor(element.clientWidth))
    const resized = new ResizeObserver(() => setWidth(Math.floor(element.clientWidth)))
    const seen = new IntersectionObserver(([entry]) => setVisible(Boolean(entry?.isIntersecting)), { threshold: 0.35 })
    resized.observe(element)
    seen.observe(element)
    return () => {
      resized.disconnect()
      seen.disconnect()
    }
  }, [])

  const report = useRef(onIndex)
  useEffect(() => {
    report.current = onIndex
  })
  useEffect(() => report.current?.(shown), [shown, key])

  const next = () => setIndex((shown + 1) % lines.length)
  const running = many && playing && visible && !still
  useEffect(() => {
    if (!running) return
    const timer = setTimeout(() => setIndex((shown + 1) % lines.length), hold * 1000)
    return () => clearTimeout(timer)
  }, [running, shown, lines, hold])

  const board = useMemo(() => (width > 0 ? planBoard(lines, width) : null), [lines, width])

  if (!lines.length) return null

  return (
    <div className={className}>
      <ul className="sr-only">
        {lines.map((line, i) => (
          <li key={i} dir="auto">{line}</li>
        ))}
      </ul>
      <div ref={box} aria-hidden="true">
        {RIGHT_TO_LEFT.test(lines[shown]!) ? (
          <p dir="auto" className="font-display text-[clamp(2.5rem,6vw,6rem)] leading-tight font-medium">{lines[shown]}</p>
        ) : (
          board && <Flaps key={`${key} ${width}`} board={board} line={lines[shown]!} still={Boolean(still)} />
        )}
      </div>
      {many && (
        <button
          type="button"
          onClick={still ? next : () => setPlaying(!playing)}
          className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm text-muted transition-colors duration-300 hover:text-ink"
        >
          {still ? <ChevronRight size={16} strokeWidth={1.5} /> : playing ? <Pause size={16} strokeWidth={1.5} /> : <Play size={16} strokeWidth={1.5} />}
          {words(still ? 'publications.board_next' : playing ? 'publications.board_pause' : 'publications.board_play')}
        </button>
      )}
    </div>
  )
}

/** Hebrew, Arabic and their relatives, whose letters join up and cannot sit on separate flaps. */
const RIGHT_TO_LEFT = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/

const HALVES = ['top', 'bottom', 'top', 'bottom'] as const

/** React lays the flaps out once; after that the flipping code writes to them. */
function Flaps({ board, line, still }: { board: Board; line: string; still: boolean }) {
  const grid = useRef<HTMLDivElement>(null)
  const [first] = useState(() => charsFor(line, board))
  const current = useRef(first)
  const { columns, cellHeight } = board
  const half = (cellHeight - 1) / 2

  useEffect(() => {
    const cells = Array.from(grid.current!.children) as HTMLElement[]
    const from = current.current
    const to = charsFor(line, board)
    current.current = to
    const stop = flip(cells, from, to, columns.length)
    if (still) stop()
    return stop
  }, [line, board, columns, still])

  return (
    <div
      ref={grid}
      // The gaps and the split across each flap show the darker board behind.
      className="grid select-none bg-[color-mix(in_srgb,var(--ink)_35%,black)] font-sans font-semibold text-bg dark:bg-bg dark:text-ink"
      style={{ gridTemplateColumns: columns.map((column) => `${column}px`).join(' '), gap: GAP, fontSize: Math.round(cellHeight * 0.66) }}
    >
      {first.map((char, i) => (
        <span key={i} className="relative block" style={{ height: cellHeight }}>
          {HALVES.map((side, j) => (
            <span
              key={j}
              className={`absolute inset-x-0 block overflow-hidden bg-ink dark:bg-surface ${side === 'top' ? 'top-0 origin-[50%_calc(100%+0.5px)]' : 'bottom-0 origin-[50%_-0.5px]'}`}
              style={{ height: half, visibility: j > 1 ? 'hidden' : undefined }}
            >
              <span className={`absolute inset-x-0 block text-center ${side === 'top' ? 'top-0' : 'bottom-0'}`} style={{ height: cellHeight, lineHeight: `${cellHeight}px` }}>
                {char}
              </span>
            </span>
          ))}
        </span>
      ))}
    </div>
  )
}
