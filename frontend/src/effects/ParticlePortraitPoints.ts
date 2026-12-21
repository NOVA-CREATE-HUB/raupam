/** What each point is made of. Drawn in this order, one flat colour at a time. */
export type Thread = 'figure' | 'green' | 'terracotta' | 'gold' | 'sand'
export const THREADS: Thread[] = ['figure', 'green', 'terracotta', 'gold', 'sand']

/** Typical colours in the artwork, used only to tell the threads apart. */
const SAMPLES: [Thread, number, number, number][] = [
  ['figure', 40, 10, 8],
  ['figure', 22, 18, 16],
  ['figure', 80, 45, 22],
  ['green', 42, 110, 58],
  ['green', 60, 88, 34],
  ['terracotta', 160, 66, 28],
  ['terracotta', 205, 110, 34],
  ['gold', 238, 172, 48],
  ['gold', 186, 140, 34],
  ['sand', 212, 180, 92],
]

export interface Points {
  count: number
  /** Where each thread's points begin; one more entry than there are threads. */
  starts: number[]
  /** Position on the drawing, in columns and rows. */
  column: Uint16Array
  row: Uint16Array
}

/** Reads the picture on a grid. Throws if the browser does not allow its pixels to be read. */
export function samplePoints(image: HTMLImageElement, columns: number): { points: Points; rows: number } {
  const { naturalWidth: width, naturalHeight: height } = image
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('No canvas')
  context.drawImage(image, 0, 0)
  const { data } = context.getImageData(0, 0, width, height)
  const pitch = width / columns
  const rows = Math.floor(height / pitch)

  const found = new Map<Thread, [number, number][]>(THREADS.map((thread) => [thread, []]))
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      // The pixel in the middle, not an average: averages turn kente into mud.
      const at = (Math.floor((row + 0.5) * pitch) * width + Math.floor((column + 0.5) * pitch)) * 4
      if (data[at + 3]! < 140) continue
      let nearest: Thread = 'figure'
      let least = Infinity
      for (const [thread, r, g, b] of SAMPLES) {
        const distance = (data[at]! - r) ** 2 + (data[at + 1]! - g) ** 2 + (data[at + 2]! - b) ** 2
        if (distance < least) {
          least = distance
          nearest = thread
        }
      }
      found.get(nearest)!.push([column, row])
    }
  }

  const all = THREADS.flatMap((thread) => found.get(thread)!)
  const starts = [0]
  for (const thread of THREADS) starts.push(starts.at(-1)! + found.get(thread)!.length)
  return {
    points: { count: all.length, starts, column: Uint16Array.from(all, ([x]) => x), row: Uint16Array.from(all, ([, y]) => y) },
    rows,
  }
}
