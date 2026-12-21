const DRUM = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
const TURN = 105 // ms for a flap in passing
const LAST = 300 // ms for the one that stays

/** The characters that come round before the target, as on a real drum. */
function approach(from: string, to: string, turns: number): string[] {
  const at = DRUM.indexOf(to)
  const passing = Array.from({ length: turns }, (_, i) =>
    at < 0 ? DRUM[1 + ((i * 11 + turns * 5) % 26)]! : DRUM[(at - turns + i + DRUM.length) % DRUM.length]!,
  )
  return [from, ...passing, to]
}

/** Falls slowly at first; the last flap rebounds a little when it lands. */
function angleAt(progress: number, landing: boolean) {
  if (!landing) return 180 * progress * progress * (3 - 2 * progress)
  const fall = Math.min(progress / 0.72, 1)
  if (fall < 1) return 180 * fall * fall
  return 180 - Math.sin(((progress - 0.72) / 0.28) * Math.PI) * 13
}

interface Flap {
  /** Upper and lower half behind, then upper and lower half of the moving leaf. */
  halves: HTMLElement[]
  steps: string[]
  delay: number
  shown: number
}

const write = (half: HTMLElement, char: string) => {
  half.firstElementChild!.textContent = char
}

/** Turns every flap that has to change. Returns a function that stops at once on the new text. */
export function flip(cells: HTMLElement[], from: string[], to: string[], columns: number): () => void {
  const flaps: Flap[] = []
  cells.forEach((cell, i) => {
    if (from[i] === to[i]) return
    const column = i % columns
    const row = Math.floor(i / columns)
    const turns = to[i] === ' ' ? 1 + ((column + row) % 2) : 3 + ((column * 7 + row * 5) % 4)
    flaps.push({
      halves: Array.from(cell.children) as HTMLElement[],
      steps: approach(from[i]!, to[i]!, turns),
      delay: column * (620 / columns) + row * 130 + ((column * 13 + row * 29) % 7) * 12,
      shown: -1,
    })
  })

  const settle = ({ halves, steps }: Flap) => {
    const char = steps.at(-1)!
    write(halves[0]!, char)
    write(halves[1]!, char)
    halves[2]!.style.visibility = halves[3]!.style.visibility = 'hidden'
  }

  let frame = 0
  const start = performance.now()
  let left = [...flaps]
  const tick = (time: number) => {
    left = left.filter((flap) => {
      const { halves, steps } = flap
      const elapsed = time - start - flap.delay
      if (elapsed < 0) return true
      const final = steps.length - 2
      const index = Math.min(Math.floor(elapsed / TURN), final)
      const landing = index === final
      const progress = (elapsed - index * TURN) / (landing ? LAST : TURN)
      if (progress >= 1) {
        settle(flap)
        return false
      }
      if (index !== flap.shown) {
        flap.shown = index
        write(halves[0]!, steps[index + 1]!)
        write(halves[1]!, steps[index]!)
        write(halves[2]!, steps[index]!)
        write(halves[3]!, steps[index + 1]!)
      }
      const angle = angleAt(progress, landing)
      const upper = angle < 90
      halves[2]!.style.visibility = upper ? 'visible' : 'hidden'
      halves[3]!.style.visibility = upper ? 'hidden' : 'visible'
      halves[upper ? 2 : 3]!.style.transform = `perspective(260px) rotateX(${(upper ? -angle : 180 - angle).toFixed(1)}deg)`
      return true
    })
    if (left.length) frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)

  return () => {
    cancelAnimationFrame(frame)
    left.forEach(settle)
  }
}
