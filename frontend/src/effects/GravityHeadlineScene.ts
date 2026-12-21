import { outlineOf } from './GravityHeadlineOutline'
import { createBody, rotate, step, type Body, type Drag } from './GravityHeadlinePhysics'
import { lettersIn } from './MagneticTypeLetters'

const STEP = 1 / 120
const HOLD = 0.6 // seconds the line stays whole before it drops
const RISE = 1.9 // seconds from the start until the second line comes up
const TOUCH_HOLD = 140 // ms a finger rests on a letter before it can be lifted straight up
const SLOW_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)'

interface Piece {
  element: HTMLElement
  body: Body
  /** Centre while the line is whole. */
  x: number
  y: number
  release: number
}

/** The same scatter each time for a given seed, so the heap can be tuned by eye. */
function scatter(seed: number) {
  let n = seed * 7919 + 17
  return () => {
    n = (n * 16807) % 2147483647
    return n / 2147483647
  }
}

/** Runs the falling line, the heap and the rising line inside one stage element. */
export function createScene(stage: HTMLElement, onDone: () => void) {
  const fallen = stage.querySelector<HTMLElement>('[data-line=fallen]')!
  const risen = stage.querySelector<HTMLElement>('[data-line=risen]')
  let pieces: Piece[] = []
  let width = 0
  let height = 0
  let gravity = 0
  let run = 0
  let clock = 0
  let playing = false
  let rose = false
  let finished = false
  let visible = false
  let frame = 0
  let last = 0
  let owed = 0
  let calm = 0
  let drag: Drag | null = null
  let press: { id: number; x: number; y: number; timer: number; piece: Piece; touch: boolean } | null = null
  let animations: Animation[] = []

  function prepare() {
    stopAnimations()
    width = stage.clientWidth
    height = stage.clientHeight
    const next = scatter(++run)
    gravity = Math.max(1500, parseFloat(getComputedStyle(fallen).fontSize) * 21)
    pieces = lettersIn(fallen).map((element) => {
      element.style.transform = ''
      const body = createBody(outlineOf(element).map(([x, y]) => [x + element.offsetLeft, y + element.offsetTop]))
      element.style.transformOrigin = `${body.x - element.offsetLeft}px ${body.y - element.offsetTop}px`
      return { element, body, x: body.x, y: body.y, release: HOLD + next() * 0.55 }
    })
    // The letters drift together as they fall, so that they land on one another.
    const left = Math.min(...pieces.map(({ x }) => x))
    const right = Math.max(...pieces.map(({ x }) => x))
    const middle = (left + right) / 2
    for (const { body } of pieces) {
      const time = Math.sqrt((2 * Math.max(height - body.y, 1)) / gravity)
      body.vx = (((middle - body.x) * 0.42) / time) * (0.75 + next() * 0.5)
      body.spin = (next() - 0.5) * 3.4
    }
    clock = calm = owed = 0
    rose = finished = false
    drag = null
  }

  function draw() {
    for (const { element, body, x, y } of pieces) {
      element.style.transform = `translate(${(body.x - x).toFixed(2)}px, ${(body.y - y).toFixed(2)}px) rotate(${body.angle.toFixed(4)}rad)`
    }
  }

  function advance() {
    clock += STEP
    const loose = pieces.filter(({ release }) => clock >= release).map(({ body }) => body)
    step(loose, STEP, gravity, width, height, drag)
    const quiet = loose.length === pieces.length && !drag && loose.every(({ vx, vy, spin }) => Math.hypot(vx, vy) < 16 && Math.abs(spin) < 0.25)
    calm = quiet ? calm + STEP : 0
  }

  function finish() {
    if (finished) return
    finished = true
    onDone()
  }

  function tick(time: number) {
    owed += Math.min((time - last) / 1000, 0.05)
    last = time
    while (owed >= STEP) {
      advance()
      owed -= STEP
    }
    draw()
    if (!rose && clock >= RISE) {
      rose = true
      if (risen) rise(risen)
      else finish()
    }
    const resting = calm > 0.35 && rose
    if (resting) stage.style.removeProperty('--moving')
    frame = resting ? 0 : requestAnimationFrame(tick)
  }

  function wake() {
    if (frame || !visible || !playing) return
    calm = 0
    last = performance.now()
    stage.style.setProperty('--moving', 'transform')
    frame = requestAnimationFrame(tick)
  }

  function sleep() {
    cancelAnimationFrame(frame)
    frame = 0
  }

  function stopAnimations() {
    for (const animation of animations) {
      animation.onfinish = null
      animation.cancel()
    }
    animations = []
  }

  /** The second line comes up through the floor, spread apart, and closes together. */
  function rise(line: HTMLElement) {
    line.style.visibility = 'visible'
    const letters = lettersIn(line)
    const middle = line.offsetLeft + line.offsetWidth / 2
    const next = scatter(run + 40)
    letters.forEach((letter, i) => {
      const depth = height - letter.offsetTop + letter.offsetHeight * 0.1
      const centre = letter.offsetLeft + letter.offsetWidth / 2
      const apart = Math.max(-letter.offsetLeft, Math.min(width - letter.offsetLeft - letter.offsetWidth, (centre - middle) * 0.12 + (next() - 0.5) * 30))
      const lean = (next() - 0.5) * 24
      const animation = letter.animate(
        [
          { transform: `translate(${apart}px, ${depth}px) rotate(${lean}deg)`, easing: SLOW_OUT },
          { transform: `translate(${apart * 0.35}px, 0) rotate(${lean * 0.15}deg)`, offset: 0.72, easing: 'cubic-bezier(0.45, 0, 0.2, 1)' },
          { transform: 'none' },
        ],
        { duration: 1800, delay: i * 30, fill: 'backwards' },
      )
      animations.push(animation)
      if (i === letters.length - 1) animation.onfinish = finish
    })
  }

  /** The heap as it ends up, without the fall. Used after a resize. */
  function settle() {
    sleep()
    prepare()
    playing = true
    clock = HOLD + 1
    for (let i = 0; i < 900 && calm < 0.3; i++) advance()
    draw()
    rose = true
    if (risen) risen.style.visibility = 'visible'
    finish()
  }

  function play() {
    sleep()
    prepare()
    playing = true
    wake()
  }

  /** Puts everything back first: one line sinks, the other is lifted off the floor. */
  function replay() {
    sleep()
    letGo()
    playing = false
    stopAnimations()
    if (risen) {
      const letters = lettersIn(risen)
      animations = letters.map((letter, i) =>
        letter.animate([{ transform: 'none' }, { transform: `translateY(${height - letter.offsetTop + letter.offsetHeight * 0.1}px)` }], {
          duration: 900,
          delay: (i % 5) * 45,
          easing: 'cubic-bezier(0.6, 0, 0.8, 0.4)',
          fill: 'both',
        }),
      )
    }
    const lifts = pieces.map(({ element }, i) =>
      element.animate([{ transform: element.style.transform || 'none' }, { transform: 'none' }], {
        duration: 1300,
        delay: (risen ? 500 : 0) + i * 22,
        easing: 'cubic-bezier(0.5, 0, 0.15, 1)',
        fill: 'both',
      }),
    )
    animations.push(...lifts)
    lifts.at(-1)!.onfinish = () => {
      if (risen) risen.style.visibility = ''
      play()
    }
  }

  // ------------------------------------------------------------- dragging

  const inStage = (x: number, y: number) => {
    const box = stage.getBoundingClientRect()
    return { x: x - box.left - stage.clientLeft, y: y - box.top - stage.clientTop }
  }

  function nearest(x: number, y: number, slack: number): Piece | null {
    let found: Piece | null = null
    let least = slack
    for (const piece of pieces) {
      const [px, py] = rotate([x - piece.body.x, y - piece.body.y], -piece.body.angle)
      const xs = piece.body.shape.map((point) => point[0])
      const ys = piece.body.shape.map((point) => point[1])
      const gap = Math.hypot(Math.max(Math.min(...xs) - px, 0, px - Math.max(...xs)), Math.max(Math.min(...ys) - py, 0, py - Math.max(...ys)))
      if (gap < least) {
        least = gap
        found = piece
      }
    }
    return found
  }

  function grab() {
    if (!press || drag) return
    const { piece, x, y } = press
    drag = { body: piece.body, hold: rotate([x - piece.body.x, y - piece.body.y], -piece.body.angle), x, y }
    stage.dataset.held = ''
    wake()
  }

  function letGo() {
    if (press) clearTimeout(press.timer)
    press = null
    drag = null
    delete stage.dataset.held
  }

  function down(event: PointerEvent) {
    if (!playing || clock < HOLD + 0.6 || press || event.button !== 0) return
    const { x, y } = inStage(event.clientX, event.clientY)
    const touch = event.pointerType !== 'mouse'
    const piece = nearest(x, y, touch ? 20 : 6)
    if (!piece) return
    // On touch a quick vertical swipe is left to the page. A sideways pull, or a
    // short rest on the letter, picks it up.
    press = { id: event.pointerId, x, y, piece, touch, timer: touch ? window.setTimeout(grab, TOUCH_HOLD) : 0 }
    if (!touch) grab()
  }

  function move(event: PointerEvent) {
    const { x, y } = inStage(event.clientX, event.clientY)
    if (!press) {
      if (event.pointerType === 'mouse') stage.toggleAttribute('data-over', playing && clock > HOLD + 0.6 && Boolean(nearest(x, y, 6)))
      return
    }
    if (event.pointerId !== press.id) return
    if (!drag) {
      const dx = Math.abs(x - press.x)
      const dy = Math.abs(y - press.y)
      if (dx > 6 && dx > dy) grab()
      else if (dy > 10) letGo()
    }
    if (drag) {
      drag.x = Math.max(0, Math.min(width, x))
      drag.y = Math.max(0, Math.min(height, y))
      wake()
    }
  }

  const up = (event: PointerEvent) => {
    if (event.pointerId === press?.id) letGo()
  }
  const keepStill = (event: TouchEvent) => {
    if (drag && event.cancelable) event.preventDefault()
  }

  stage.addEventListener('pointerdown', down)
  stage.addEventListener('touchmove', keepStill, { passive: false })
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', up)

  return {
    play,
    replay,
    settle,
    get started() {
      return playing || animations.length > 0
    },
    show(on: boolean) {
      visible = on
      if (on) wake()
      else sleep()
    },
    destroy() {
      sleep()
      letGo()
      stopAnimations()
      stage.removeEventListener('pointerdown', down)
      stage.removeEventListener('touchmove', keepStill)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      for (const { element } of pieces) element.style.transform = ''
      if (risen) risen.style.visibility = ''
    },
  }
}
