import { useStill } from '../lib/motion'
import { useEffect, useRef } from 'react'
import { useSettings } from '../lib/settings'
import { fontReady, kernLetters, Letters, lettersIn } from './MagneticTypeLetters'

// Distances are in em, so the feel is the same at every size.
const REACH = 1.7
// Less across than down, so that close-set letters do not run into each other.
const ACROSS = 0.09
const DOWN = 0.16
const LEAN = 11 // degrees
// A little under critical damping: the letters swing past once, then rest.
const STIFFNESS = 46
const DAMPING = 8.5

interface Letter {
  element: HTMLElement
  /** Centre at rest, relative to the line. */
  x: number
  y: number
  // Shift across, shift down and lean, each with its speed.
  now: [number, number, number]
  speed: [number, number, number]
}

/** Display text whose letters lean towards the pointer. */
export function MagneticType({ text, className }: { text: string; className?: string }) {
  const line = useRef<HTMLSpanElement>(null)
  const still = useStill()
  const { magnetic } = useSettings().settings.features

  useEffect(() => {
    const root = line.current
    if (!root) return
    let letters: Letter[] = []
    let size = 16
    let pointer: { x: number; y: number } | null = null
    let frame = 0
    let last = 0
    let live = true

    const measure = () => {
      size = parseFloat(getComputedStyle(root).fontSize)
      letters = lettersIn(root).map((element, i) => ({
        element,
        x: element.offsetLeft + element.offsetWidth / 2,
        y: element.offsetTop + element.offsetHeight / 2,
        now: letters[i]?.now ?? [0, 0, 0],
        speed: letters[i]?.speed ?? [0, 0, 0],
      }))
    }

    const tick = (time: number) => {
      const dt = Math.min((time - last) / 1000, 1 / 30)
      last = time
      const box = root.getBoundingClientRect()
      // The footer draws the line smaller than it is laid out.
      const drawn = box.width / root.offsetWidth || 1
      let moving = false
      for (const letter of letters) {
        const { now, speed, element } = letter
        let goal: [number, number, number] = [0, 0, 0]
        if (pointer) {
          const dx = ((pointer.x - box.left) / drawn - letter.x) / size
          const dy = ((pointer.y - box.top) / drawn - letter.y) / size
          const distance = Math.hypot(dx, dy)
          if (distance < REACH) {
            const pull = (1 - (distance / REACH) ** 2) ** 2
            // Eases to nothing right under the pointer, so letters do not flip sides.
            const along = distance / (distance + 0.35)
            const unit = distance || 1
            goal = [(dx / unit) * along * pull * ACROSS, (dy / unit) * along * pull * DOWN, (dx / unit) * along * pull * LEAN]
          }
        }
        for (let k = 0; k < 3; k++) {
          const scale = k === 2 ? 60 : 1
          speed[k]! += ((goal[k]! - now[k]!) * STIFFNESS - speed[k]! * DAMPING) * dt
          now[k]! += speed[k]! * dt
          if (Math.abs(speed[k]!) > 0.002 * scale || Math.abs(goal[k]! - now[k]!) > 0.0006 * scale) moving = true
        }
        element.style.transform = `translate(${now[0].toFixed(4)}em, ${now[1].toFixed(4)}em) skewX(${(-now[2]).toFixed(2)}deg)`
      }
      if (moving) frame = requestAnimationFrame(tick)
      else {
        frame = 0
        if (!pointer) for (const { element } of letters) element.style.transform = ''
      }
    }

    const wake = () => {
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
    const move = (event: PointerEvent) => {
      const box = root.getBoundingClientRect()
      const margin = REACH * size
      const near =
        event.clientX > box.left - margin && event.clientX < box.right + margin && event.clientY > box.top - margin && event.clientY < box.bottom + margin
      if (near) pointer = { x: event.clientX, y: event.clientY }
      else if (pointer) pointer = null
      else return
      wake()
    }
    const release = () => {
      if (!pointer) return
      pointer = null
      wake()
    }
    const lift = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') release()
    }

    // The pointer is only followed while the line is on screen.
    const listen = (on: boolean) => {
      const change = on ? window.addEventListener : window.removeEventListener
      change('pointermove', move as EventListener, { passive: true })
      change('pointerdown', move as EventListener, { passive: true })
      change('pointerup', lift as EventListener)
      change('pointercancel', release)
      document.documentElement[on ? 'addEventListener' : 'removeEventListener']('pointerleave', release)
      if (!on) release()
    }

    const seen = new IntersectionObserver(([entry]) => listen(Boolean(entry?.isIntersecting)), { rootMargin: '80px' })
    const resized = new ResizeObserver(measure)
    fontReady(root).then(() => {
      if (!live) return
      kernLetters(root)
      measure()
      if (still) return
      seen.observe(root)
      resized.observe(root)
    })

    return () => {
      live = false
      seen.disconnect()
      resized.disconnect()
      listen(false)
      cancelAnimationFrame(frame)
      for (const { element } of letters) element.style.transform = ''
    }
  }, [text, still, magnetic])

  if (!magnetic) return <p className={className}>{text}</p>

  return (
    <p className={className}>
      <span className="sr-only">{text}</span>
      <span ref={line} aria-hidden="true" className="relative block select-none [&_[data-letter]]:origin-[50%_80%]">
        <Letters text={text} />
      </span>
    </p>
  )
}
