import { samplePoints, THREADS, type Points, type Thread } from './ParticlePortraitPoints'

const STIFFNESS = 30
const DAMPING = 7

function colours(canvas: HTMLElement): Record<Thread, string> {
  const style = getComputedStyle(canvas)
  const token = (name: string) => style.getPropertyValue(name).trim()
  /** The same hue at a lightness that shows on a dark wall. */
  const lit = (name: string, lightness: number, strength: number) => `oklch(from ${token(name)} ${lightness} calc(c * ${strength}) h)`
  // Some sections are dark in both themes.
  const dark = Boolean(canvas.closest('.dark'))
  return {
    // On the dark wall the figures turn a warm umber: their own brown would vanish, linen would whiten them.
    figure: dark ? lit('--rust', 0.52, 0.56) : token('--ink'),
    green: dark ? lit('--leaf', 0.57, 1.15) : token('--leaf'),
    terracotta: dark ? token('--orange') : token('--rust'),
    gold: token('--sun'),
    sand: token('--gold'),
  }
}

/** Draws the picture as a field of short threads that gather, and give way to the pointer. */
export function createPortrait(canvas: HTMLCanvasElement, image: HTMLImageElement, still: boolean) {
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No canvas')
  let points: Points
  let home: Float32Array // x, y at rest, in device pixels
  let from: Float32Array // x, y in the crowd
  let timing: Float32Array // delay, duration, sway
  let offset: Float32Array // x, y pushed away by the pointer
  let speed: Float32Array
  let long = 1
  let short = 1
  let paint = colours(canvas)
  let columns = 0
  let ratio = 1
  let clock = 0
  let end = 0
  let gathering = !still
  let started = false
  let visible = false
  let pointer: { x: number; y: number } | null = null
  let frame = 0
  let last = 0

  function layout() {
    const { clientWidth: width, clientHeight: height } = canvas
    if (!width || !height) return
    const phone = width < 560 || matchMedia('(pointer: coarse)').matches
    ratio = Math.min(devicePixelRatio || 1, phone ? 1.5 : 2)
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    const shape = image.naturalWidth / image.naturalHeight
    const drawn = Math.min(width, height * shape)
    const wanted = Math.round(Math.max(76, Math.min(phone ? 104 : 164, drawn / 4.6)))
    if (wanted !== columns) {
      points = samplePoints(image, wanted).points
      columns = wanted
      offset = new Float32Array(points.count * 2)
      speed = new Float32Array(points.count * 2)
    }

    const pitch = (drawn / columns) * ratio
    const left = (canvas.width - columns * pitch) / 2
    const top = (canvas.height - (columns * pitch) / shape) / 2
    // Over and under, like a plain weave: long threads one way, then the other.
    long = Math.max(1, Math.round(pitch * 0.94))
    short = Math.max(1, Math.round(pitch * 0.72))

    home = new Float32Array(points.count * 2)
    from = new Float32Array(points.count * 2)
    timing = new Float32Array(points.count * 3)
    end = 0
    const bell = () => (Math.random() + Math.random() + Math.random()) / 1.5 - 1
    const cloth = points.starts[1]!
    for (let i = 0; i < points.count; i++) {
      const column = points.column[i]!
      const row = points.row[i]!
      const first = column < columns / 2
      home[i * 2] = Math.round(left + (column + 0.5) * pitch)
      home[i * 2 + 1] = Math.round(top + (row + 0.5) * pitch)
      from[i * 2] = canvas.width * ((first ? 0.2 : 0.8) + bell() * 0.25)
      from[i * 2 + 1] = canvas.height * (0.5 + bell() * 0.62)
      // The people arrive first; the cloth that joins them follows.
      const delay = 0.35 + Math.random() * 0.8 + (i < cloth ? 0 : 0.9)
      const duration = 1.9 + Math.random() * 0.9
      timing[i * 3] = delay
      timing[i * 3 + 1] = duration
      timing[i * 3 + 2] = bell() * canvas.height * 0.14
      end = Math.max(end, delay + duration)
    }
    draw()
  }

  function draw() {
    if (!context) return
    context.clearRect(0, 0, canvas.width, canvas.height)
    const { column, row, starts } = points
    THREADS.forEach((thread, t) => {
      context.fillStyle = paint[thread]
      for (let i = starts[t]!; i < starts[t + 1]!; i++) {
        let x = home[i * 2]!
        let y = home[i * 2 + 1]!
        if (gathering) {
          const progress = Math.max(0, Math.min(1, (clock - timing[i * 3]!) / timing[i * 3 + 1]!))
          const eased = progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2
          const sway = timing[i * 3 + 2]! * (Math.sin(eased * Math.PI) + (1 - eased) * 0.12 * Math.sin(clock * 0.9 + i))
          x = from[i * 2]! + (x - from[i * 2]!) * eased
          y = from[i * 2 + 1]! + (y - from[i * 2 + 1]!) * eased + sway
        }
        x += offset[i * 2]!
        y += offset[i * 2 + 1]!
        const across = (column[i]! + row[i]!) % 2 === 0
        const w = across ? long : short
        const h = across ? short : long
        context.fillRect(x - (w >> 1), y - (h >> 1), w, h)
      }
    })
  }

  /** Moves the pushed points on; false once all of them are back. */
  function push(dt: number) {
    const reach = Math.max(38, Math.min(84, canvas.clientWidth * 0.1)) * ratio
    const force = reach * 26
    let moving = false
    for (let i = 0; i < points.count; i++) {
      const a = i * 2
      const b = a + 1
      let fx = 0
      let fy = 0
      if (pointer) {
        const dx = home[a]! + offset[a]! - pointer.x
        const dy = home[b]! + offset[b]! - pointer.y
        const square = dx * dx + dy * dy
        if (square < reach * reach) {
          const distance = Math.sqrt(square) || 1
          const strength = ((1 - distance / reach) * force) / distance
          fx = dx * strength
          fy = dy * strength
        }
      }
      if (!fx && !fy && !offset[a] && !offset[b]) continue
      speed[a]! += (fx - offset[a]! * STIFFNESS - speed[a]! * DAMPING) * dt
      speed[b]! += (fy - offset[b]! * STIFFNESS - speed[b]! * DAMPING) * dt
      offset[a]! += speed[a]! * dt
      offset[b]! += speed[b]! * dt
      const energy = Math.abs(speed[a]!) + Math.abs(speed[b]!)
      if (energy > 1.5) moving = true
      else if (!fx && !fy && Math.abs(offset[a]!) + Math.abs(offset[b]!) < 0.4) offset[a] = offset[b] = speed[a] = speed[b] = 0
      else if (!fx && !fy) moving = true
    }
    return moving
  }

  function tick(time: number) {
    const dt = Math.min((time - last) / 1000, 1 / 30)
    last = time
    if (gathering) {
      clock += dt
      if (clock >= end) gathering = false
    }
    const moving = push(dt)
    draw()
    frame = gathering || moving ? requestAnimationFrame(tick) : 0
  }

  function wake() {
    if (frame || still || !visible || !started) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }
  function sleep() {
    cancelAnimationFrame(frame)
    frame = 0
  }

  const move = (event: PointerEvent) => {
    if (still) return
    const box = canvas.getBoundingClientRect()
    pointer = { x: (event.clientX - box.left) * ratio, y: (event.clientY - box.top) * ratio }
    wake()
  }
  const leave = () => {
    if (!pointer) return
    pointer = null
    wake()
  }
  const lift = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') leave()
  }
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerdown', move)
  canvas.addEventListener('pointerup', lift)
  canvas.addEventListener('pointerleave', leave)
  canvas.addEventListener('pointercancel', leave)

  const seen = new IntersectionObserver(
    ([entry]) => {
      visible = Boolean(entry?.isIntersecting)
      if (entry && entry.intersectionRatio >= 0.35) started = true
      if (visible) wake()
      else sleep()
    },
    { threshold: [0, 0.35] },
  )
  const themed = new MutationObserver(() => {
    paint = colours(canvas)
    if (!frame) draw()
  })
  let width = canvas.clientWidth
  let height = canvas.clientHeight
  const resized = new ResizeObserver(() => {
    if (canvas.clientWidth === width && canvas.clientHeight === height) return
    width = canvas.clientWidth
    height = canvas.clientHeight
    layout()
  })
  layout()
  seen.observe(canvas)
  resized.observe(canvas)
  themed.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })

  return () => {
    sleep()
    seen.disconnect()
    resized.disconnect()
    themed.disconnect()
    canvas.removeEventListener('pointermove', move)
    canvas.removeEventListener('pointerdown', move)
    canvas.removeEventListener('pointerup', lift)
    canvas.removeEventListener('pointerleave', leave)
    canvas.removeEventListener('pointercancel', leave)
  }
}
