import type { CSSProperties } from 'react'
import { memo, useId, useMemo } from 'react'

/** The logo's own kente dyes. They stay the same in both themes, as dyed thread does. */
const DYE = {
  '--ink': 'var(--brown)',
  '--accent': 'var(--rust)',
  '--gold': 'var(--sun)',
  '--surface': 'var(--linen)',
} as CSSProperties

/**
 * A flat woven cloth in the manner of kente: narrow strips, each woven as a
 * repeating run of patterned blocks, sewn edge to edge. Every strip is drawn on
 * a grid 24 cells wide, so all shapes are made of whole "threads" and stay
 * crisp. Colours come only from the theme variables.
 */

export type Thread = { seed: number; category: number }

type Colour = 'accent' | 'gold' | 'ink' | 'surface' | 'leaf' | 'line'
/** Ground, figure, contrast, highlight. */
type Palette = readonly [Colour, Colour, Colour, Colour]
/** Which palette entry to use at a cell of a block that is `h` rows tall. */
type Motif = (x: number, y: number, h: number) => 0 | 1 | 2 | 3

const CELLS = 24 // strip width, including a two-cell selvedge on each side
const INNER = 20
const MAJOR = 36 // rows in a patterned block
const MINOR = 12 // rows in the narrow block between two patterned ones
const REPEAT = 2 * (MAJOR + MINOR)
const REPEATS = 5
const LENGTH = REPEAT * REPEATS // drawn length: 20 times the strip's width

/** Distance from the nearest side edge: 0 at the edge, 9 at the middle. */
const inset = (x: number) => Math.min(x, INNER - 1 - x)
/** Distance from the horizontal centre line, counted from 0 on both sides. */
const fromMiddle = (y: number, h: number) => Math.floor(Math.abs(y - (h - 1) / 2))

// ------------------------------------------------------------ large motifs

/** Nested stepped chevrons, each outlined in the figure colour. */
const chevrons: Motif = (x, y) => {
  const t = (y + 36 - 2 * Math.floor(inset(x) / 2)) % 12
  if (t < 4) return 0
  if (t < 6) return 1
  return t < 10 ? 2 : 1
}

/** Rows of close, saw-toothed zigzags. */
const zigzags: Motif = (x, y, h) => {
  if (y < 2 || y >= h - 2) return 2
  const m = Math.min(x % 10, 9 - (x % 10))
  return (y + 2 * m) % 8 < 4 ? 1 : 0
}

/** One heavy stepped bolt between two fringes of fine stripes. */
const bolt: Motif = (x, y, h) => {
  const m = Math.min(x % 10, 9 - (x % 10))
  const edge = Math.min(y, h - 1 - y)
  if (edge < 7) return x % 2 === 0 && edge < 5 + (Math.floor(x / 2) % 2) * 2 ? 2 : 0
  const t = y - Math.floor(h / 2) + 2 * m - 4
  if (t >= -3 && t < 3) return 1
  return 0
}

/** A stepped lozenge with nested outlines. */
const lozenge: Motif = (x, y, h) => {
  const d = Math.floor((9 - inset(x)) / 2) + Math.floor(fromMiddle(y, h) / 3)
  if (d < 1) return 3
  if (d < 2) return 2
  if (d < 4) return 1
  if (d < 5) return 0
  return d < 6 ? 2 : 0
}

/** Two stepped pyramids meeting at their points. */
const hourglass: Motif = (x, y, h) => {
  const across = Math.floor((9 - inset(x)) / 2)
  const up = Math.floor(fromMiddle(y, h) / 3)
  if (across < up - 1) return 2
  if (across <= up) return 1
  return across - up > 2 ? 3 : 0
}

/** Staggered floats, like bricks stood on end. */
const floats: Motif = (x, y) => {
  // Five floats; the middle one is a cell wider, to keep the block symmetrical.
  const m = inset(x)
  if (m === 3 || m === 7) return 0
  const t = (y + (m > 3 && m < 7 ? 6 : 0)) % 12
  if (t < 7) return 1
  return t > 7 && t < 11 ? 2 : 0
}

/** Fine warp stripes crossed by evenly spaced weft lines. */
const plaid: Motif = (x, y) => {
  if (y % 6 < 2) return x % 4 < 2 ? 2 : 1
  return x % 4 < 2 ? 1 : 0
}

/** Three rows of stepped peaks, each with a small core. */
const peaks: Motif = (x, y) => {
  const m = Math.min(x % 10, 9 - (x % 10))
  const t = (y % 12) - 2 * (4 - m)
  if (t < 0) return 0
  return t < 4 ? 1 : 2
}

// ------------------------------------------------------------ small motifs

const comb: Motif = (x, y, h) => {
  const edge = Math.min(y, h - 1 - y)
  if (edge === 0) return 1
  return x % 2 === 0 && edge > 1 + (Math.floor(x / 2) % 2) ? 1 : 0
}

const bars: Motif = (_x, y, h) => {
  const edge = Math.min(y, h - 1 - y)
  if (edge < 2) return 1
  if (edge === 2) return 0
  return edge < 5 ? 2 : 3
}

const checks: Motif = (x, y, h) => {
  if (y < 2 || y >= h - 2) return 2
  return (Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? 1 : 0
}

const teeth: Motif = (x, y) => {
  const m = Math.min(x % 4, 3 - (x % 4))
  if (y < 2 || y > 9) return 1
  return y < 4 + m * 2 ? 1 : y > 8 ? 2 : 0
}

// ---------------------------------------------------------------- families

type Family = {
  palette: Palette
  /** Colouring of the second large block, so that a strip has two voices. */
  answer: Palette
  major: readonly [Motif, Motif]
  minor: readonly Motif[]
}

const FAMILIES: readonly Family[] = [
  {
    palette: ['gold', 'leaf', 'accent', 'ink'],
    answer: ['leaf', 'gold', 'ink', 'accent'],
    major: [zigzags, plaid],
    minor: [comb, bars],
  },
  {
    palette: ['leaf', 'gold', 'ink', 'surface'],
    answer: ['gold', 'leaf', 'accent', 'ink'],
    major: [chevrons, chevrons],
    minor: [bars, checks],
  },
  {
    palette: ['ink', 'gold', 'accent', 'surface'],
    answer: ['accent', 'gold', 'ink', 'leaf'],
    major: [bolt, peaks],
    minor: [comb, teeth],
  },
  {
    palette: ['gold', 'accent', 'ink', 'leaf'],
    answer: ['leaf', 'gold', 'ink', 'accent'],
    major: [floats, plaid],
    minor: [checks, comb],
  },
  {
    palette: ['accent', 'gold', 'ink', 'leaf'],
    answer: ['leaf', 'gold', 'ink', 'surface'],
    major: [lozenge, zigzags],
    minor: [bars, comb],
  },
  {
    palette: ['leaf', 'ink', 'gold', 'accent'],
    answer: ['gold', 'ink', 'leaf', 'accent'],
    major: [hourglass, bolt],
    minor: [teeth, bars],
  },
  {
    palette: ['accent', 'gold', 'ink', 'leaf'],
    answer: ['leaf', 'gold', 'accent', 'ink'],
    major: [bolt, lozenge],
    minor: [comb, checks],
  },
  {
    palette: ['gold', 'leaf', 'ink', 'accent'],
    answer: ['ink', 'gold', 'leaf', 'accent'],
    major: [zigzags, hourglass],
    minor: [checks, bars],
  },
]

// ----------------------------------------------------------------- weaving

/** mulberry32: small, fast and the same everywhere. */
function random(seed: number): () => number {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Shape = { colour: Colour; d: string }

/** Turn a grid of colours into one path per colour, merging equal rows. */
function trace(w: number, h: number, at: (x: number, y: number) => Colour): Shape[] {
  const paths = new Map<Colour, string>()
  let open = new Map<string, { colour: Colour; x: number; y: number; w: number }>()
  const close = (r: { colour: Colour; x: number; y: number; w: number }, end: number) =>
    paths.set(
      r.colour,
      `${paths.get(r.colour) ?? ''}M${r.x} ${r.y}h${r.w}v${end - r.y}h-${r.w}z`,
    )
  for (let y = 0; y < h; y++) {
    const row: typeof open = new Map()
    for (let x = 0; x < w; ) {
      const colour = at(x, y)
      const start = x
      while (x < w && at(x, y) === colour) x++
      const key = `${colour} ${start} ${x}`
      row.set(key, open.get(key) ?? { colour, x: start, y, w: x - start })
    }
    for (const [key, run] of open) if (!row.has(key)) close(run, y)
    open = row
  }
  for (const run of open.values()) close(run, h)
  return [...paths].map(([colour, d]) => ({ colour, d }))
}

function weave(seed: number, category: number): Shape[] {
  const index = ((Math.trunc(category) % FAMILIES.length) + FAMILIES.length) % FAMILIES.length
  const family = FAMILIES[index]!
  const next = random(Math.imul(seed | 0, 2654435761) ^ index)
  const pick = <T,>(items: readonly T[]): T => items[Math.floor(next() * items.length)]!

  const { palette, answer, major } = family
  const minorA = pick(family.minor)
  const minorB = pick(family.minor)
  // Half of the strips start half a repeat later, which sets large blocks
  // against small ones across the cloth, as weavers do.
  const drop = next() < 0.5 ? 0 : REPEAT / 2
  const flip = next() < 0.5

  const blocks = [
    { from: 0, h: MAJOR, motif: major[0], palette },
    { from: MAJOR, h: MINOR, motif: minorA, palette: answer },
    { from: MAJOR + MINOR, h: MAJOR, motif: major[1], palette: answer },
    { from: 2 * MAJOR + MINOR, h: MINOR, motif: minorB, palette },
  ]

  return trace(CELLS, REPEAT, (x, y) => {
    if (x === 0 || x === CELLS - 1) return 'ink'
    const row = (y + drop) % REPEAT
    const block = blocks.find((b) => row < b.from + b.h)!
    if (x === 1 || x === CELLS - 2) return palette[0] === 'gold' ? 'leaf' : 'gold'
    const local = row - block.from
    return block.palette[block.motif(x - 2, flip ? block.h - 1 - local : local, block.h)]
  })
}

const paint = (shapes: Shape[]) =>
  shapes.map(({ colour, d }) => <path key={colour} d={d} fill={`var(--${colour})`} />)

// -------------------------------------------------------------- components

type StripProps = Thread & {
  width: number | string
  height: number | string
  x?: number | string
}

/** One woven strip. Meant for 24 to 60px wide and up to 20 times as tall. */
export const Strip = memo(function Strip({ seed, category, width, height, x }: StripProps) {
  const id = useId()
  const shapes = useMemo(() => weave(seed, category), [seed, category])
  return (
    <svg style={DYE}
      x={x}
      width={width}
      height={height}
      viewBox={`0 0 ${CELLS} ${LENGTH}`}
      preserveAspectRatio="xMidYMin slice"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <g id={id}>{paint(shapes)}</g>
      {Array.from({ length: REPEATS - 1 }, (_, i) => (
        <use key={i} href={`#${id}`} y={(i + 1) * REPEAT} />
      ))}
    </svg>
  )
})

type ClothProps = {
  threads: readonly Thread[]
  className?: string
  /** Describes the cloth to screen readers. Without it the cloth is decorative. */
  label?: string
  /**
   * Number of strips the loom holds. While there are fewer threads than this,
   * the rest of the width shows bare warp; beyond it, strips get narrower.
   */
  capacity?: number
}

/** Strips sewn edge to edge. Give it a height through `className`. */
export function Cloth({ threads, className, label, capacity = 12 }: ClothProps) {
  const warp = useId()
  const slots = Math.max(threads.length, capacity, 1)
  const share = 100 / slots
  const seen = new Map<string, number>()

  return (
    <svg style={DYE}
      className={className}
      width="100%"
      height="100%"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {threads.length < slots && (
        <>
          <pattern id={warp} width="6" height="6" patternUnits="userSpaceOnUse">
            <path d="M0 0h1v6h-1z" fill="var(--line)" shapeRendering="crispEdges" />
          </pattern>
          <rect
            x={`${threads.length * share}%`}
            width={`${(slots - threads.length) * share}%`}
            height="100%"
            fill={`url(#${warp})`}
          />
        </>
      )}
      {threads.map(({ seed, category }, i) => {
        const name = `${seed}-${category}`
        const copy = seen.get(name) ?? 0
        seen.set(name, copy + 1)
        return (
          <g key={`${name}-${copy}`} data-thread={name}>
            <Strip
              seed={seed}
              category={category}
              x={`${i * share}%`}
              width={`${share}%`}
              height="100%"
            />
          </g>
        )
      })}
    </svg>
  )
}

const BAND_WIDTH = 60
const BAND_HEIGHT = 16

/** Stepped peaks, broken at intervals by a comb of fine stripes. */
const band = trace(BAND_WIDTH, BAND_HEIGHT, (x, y) => {
  if (y === 0 || y === BAND_HEIGHT - 1) return 'ink'
  if (y === 1 || y === BAND_HEIGHT - 2) return 'gold'
  if (x >= 40) {
    if (x < 42 || x >= 58) return 'ink'
    return x % 2 ? 'gold' : 'accent'
  }
  const m = Math.min(x % 20, 19 - (x % 20))
  const t = y - 2 - (10 - 2 * Math.floor(m / 2)) + 2
  if (t < 0) return 'ink'
  return t < 3 ? 'gold' : 'accent'
})

/** A slim woven border, 16px tall and as wide as its container. */
export function Band({ className }: { className?: string }) {
  const id = useId()
  return (
    <svg style={DYE} className={className} width="100%" height={BAND_HEIGHT} aria-hidden="true">
      <pattern
        id={id}
        width={BAND_WIDTH}
        height={BAND_HEIGHT}
        patternUnits="userSpaceOnUse"
        shapeRendering="crispEdges"
      >
        {paint(band)}
      </pattern>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  )
}
