import type { Point } from './GravityHeadlinePhysics'

const SIZE = 96
const PAD = 48
const MAX_CORNERS = 9

const turn = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])

function hull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = (list: Point[]) => {
    const out: Point[] = []
    for (const point of list) {
      while (out.length > 1 && turn(out[out.length - 2]!, out[out.length - 1]!, point) <= 0) out.pop()
      out.push(point)
    }
    return out.slice(0, -1)
  }
  return [...half(sorted), ...half(sorted.reverse())]
}

/** Drops the corners that matter least until few enough are left. */
function simplify(points: Point[]): Point[] {
  const out = [...points]
  while (out.length > MAX_CORNERS) {
    let least = 0
    let smallest = Infinity
    out.forEach((point, i) => {
      const area = Math.abs(turn(out[(i + out.length - 1) % out.length]!, point, out[(i + 1) % out.length]!))
      if (area < smallest) {
        smallest = area
        least = i
      }
    })
    out.splice(least, 1)
  }
  return out
}

/**
 * The shape a letter would have if a thread were pulled tight around it, in
 * pixels from the top left of its own box. This is what the letters collide with.
 */
export function outlineOf(letter: HTMLElement): Point[] {
  const style = getComputedStyle(letter)
  const size = parseFloat(style.fontSize)
  const width = letter.offsetWidth
  const height = letter.offsetHeight
  const box: Point[] = [[0, height * 0.2], [width, height * 0.2], [width, height * 0.8], [0, height * 0.8]]
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE + PAD * 2
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return box
  context.font = `${style.fontStyle} ${style.fontWeight} ${SIZE}px ${style.fontFamily}`
  const text = letter.textContent ?? ''
  const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = context.measureText(text)
  context.fillText(text, PAD, PAD + SIZE * 0.7)

  const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
  const scale = size / SIZE
  const baseline = height / 2 + ((ascent - descent) / 2) * scale
  const inked: Point[] = []
  for (let y = 0; y < canvas.height; y++) {
    // Only the first and last inked pixels of a row can be on the hull.
    let first = -1
    let last = -1
    for (let x = 0; x < canvas.width; x++) {
      if (data[(y * canvas.width + x) * 4 + 3]! < 110) continue
      if (first < 0) first = x
      last = x
    }
    if (first < 0) continue
    const top = (y - PAD - SIZE * 0.7) * scale + baseline
    const left = (first - PAD) * scale
    const right = (last + 1 - PAD) * scale
    inked.push([left, top], [right, top], [left, top + scale], [right, top + scale])
  }
  const outline = simplify(hull(inked))
  return outline.length > 2 ? outline : box
}
