/**
 * A small rigid-body solver for convex shapes: separating axes to find contacts,
 * then repeated impulses with friction and bounce. Pixels and seconds, y down.
 */

export type Point = [number, number]

export interface Body {
  /** Outline around the centre of mass. */
  shape: Point[]
  x: number
  y: number
  angle: number
  vx: number
  vy: number
  spin: number
  inverseMass: number
  inverseInertia: number
}

interface Placed {
  body: Body
  points: Point[]
  normals: Point[]
  reach: number
}

interface Contact {
  a: Body | null // null is the box itself
  b: Body
  x: number
  y: number
  /** Points from a to b. */
  nx: number
  ny: number
  bias: number
  bounce: number
  push: number
  rub: number
}

export interface Drag {
  body: Body
  /** Where the body is held, in its own coordinates. */
  hold: Point
  x: number
  y: number
}

const BOUNCE = 0.24
const FRICTION = 0.55
const SLOP = 0.4
const PASSES = 14

const cross = (ax: number, ay: number, bx: number, by: number) => ax * by - ay * bx

export function rotate([x, y]: Point, angle: number): Point {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return [x * c - y * s, x * s + y * c]
}

/** Area, centre and second moment of an outline. */
function massOf(points: Point[]) {
  let area = 0
  let cx = 0
  let cy = 0
  let inertia = 0
  points.forEach(([x0, y0], i) => {
    const [x1, y1] = points[(i + 1) % points.length]!
    const c = cross(x0, y0, x1, y1)
    area += c / 2
    cx += ((x0 + x1) * c) / 6
    cy += ((y0 + y1) * c) / 6
    inertia += (c * (x0 * x0 + x0 * x1 + x1 * x1 + y0 * y0 + y0 * y1 + y1 * y1)) / 12
  })
  return { area: Math.abs(area), centre: [cx / area, cy / area] as Point, inertia: Math.abs(inertia) }
}

/** A body at rest from an outline in stage coordinates. */
export function createBody(outline: Point[]): Body {
  const { centre } = massOf(outline)
  const shape = outline.map(([x, y]): Point => [x - centre[0], y - centre[1]])
  const { area, inertia } = massOf(shape)
  // Light pieces such as commas would be thrown about, so mass has a floor.
  const mass = Math.max(area, 150)
  return {
    shape,
    x: centre[0],
    y: centre[1],
    angle: 0,
    vx: 0,
    vy: 0,
    spin: 0,
    inverseMass: 1 / mass,
    inverseInertia: 1 / Math.max((inertia * mass) / area, mass * 12),
  }
}

function place(body: Body): Placed {
  const points = body.shape.map((point): Point => {
    const [x, y] = rotate(point, body.angle)
    return [x + body.x, y + body.y]
  })
  const normals = points.map(([x0, y0], i): Point => {
    const [x1, y1] = points[(i + 1) % points.length]!
    const length = Math.hypot(x1 - x0, y1 - y0) || 1
    const nx = (y1 - y0) / length
    const ny = -(x1 - x0) / length
    // The centre is inside, so a normal that faces it is the wrong way round.
    return (x0 - body.x) * nx + (y0 - body.y) * ny < 0 ? [-nx, -ny] : [nx, ny]
  })
  const reach = Math.max(...body.shape.map(([x, y]) => Math.hypot(x, y)))
  return { body, points, normals, reach }
}

/** The face of `a` that `b` is furthest outside of (or least deep into). */
function bestFace(a: Placed, b: Placed) {
  let face = 0
  let depth = -Infinity
  a.normals.forEach(([nx, ny], i) => {
    const [ax, ay] = a.points[i]!
    let nearest = Infinity
    for (const [x, y] of b.points) nearest = Math.min(nearest, (x - ax) * nx + (y - ay) * ny)
    if (nearest > depth) {
      depth = nearest
      face = i
    }
  })
  return { face, depth }
}

function clip([p, q]: [Point, Point], nx: number, ny: number, limit: number): [Point, Point] | null {
  const dp = p[0] * nx + p[1] * ny - limit
  const dq = q[0] * nx + q[1] * ny - limit
  if (dp > 0 && dq > 0) return null
  if (dp <= 0 && dq <= 0) return [p, q]
  const t = dp / (dp - dq)
  const cut: Point = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
  return dp > 0 ? [cut, q] : [p, cut]
}

function touching(a: Placed, b: Placed, add: (a: Body, b: Body, x: number, y: number, nx: number, ny: number, depth: number) => void) {
  if (Math.hypot(a.body.x - b.body.x, a.body.y - b.body.y) > a.reach + b.reach) return
  const fromA = bestFace(a, b)
  if (fromA.depth > 0) return
  const fromB = bestFace(b, a)
  if (fromB.depth > 0) return

  const flip = fromB.depth > fromA.depth + 0.2
  const [main, other, face] = flip ? [b, a, fromB.face] : [a, b, fromA.face]
  const [nx, ny] = main.normals[face]!
  let facing = 0
  let least = Infinity
  other.normals.forEach(([x, y], i) => {
    const dot = x * nx + y * ny
    if (dot < least) {
      least = dot
      facing = i
    }
  })

  const start = main.points[face]!
  const end = main.points[(face + 1) % main.points.length]!
  const length = Math.hypot(end[0] - start[0], end[1] - start[1]) || 1
  const tx = (end[0] - start[0]) / length
  const ty = (end[1] - start[1]) / length
  let edge = clip([other.points[facing]!, other.points[(facing + 1) % other.points.length]!], -tx, -ty, -(start[0] * tx + start[1] * ty))
  edge = edge && clip(edge, tx, ty, end[0] * tx + end[1] * ty)
  for (const [x, y] of edge ?? []) {
    const depth = (x - start[0]) * nx + (y - start[1]) * ny
    if (depth <= 0) add(a.body, b.body, x, y, flip ? -nx : nx, flip ? -ny : ny, -depth)
  }
}

/** Moves every body on by `dt` seconds inside a box that has its floor at `height`. */
export function step(bodies: Body[], dt: number, gravity: number, width: number, height: number, drag: Drag | null) {
  for (const body of bodies) body.vy += gravity * dt

  if (drag) {
    const { body } = drag
    const [rx, ry] = rotate(drag.hold, body.angle)
    // A soft pull towards the hand; heavy enough that the letter swings behind it.
    const rate = 14
    const wantX = Math.max(-2600, Math.min(2600, (drag.x - body.x - rx) * rate))
    const wantY = Math.max(-2600, Math.min(2600, (drag.y - body.y - ry) * rate))
    const dvx = wantX - (body.vx - body.spin * ry)
    const dvy = wantY - (body.vy + body.spin * rx)
    const mass = 1 / (body.inverseMass + (rx * rx + ry * ry) * body.inverseInertia * 0.5)
    const ix = dvx * mass * 0.35
    const iy = dvy * mass * 0.35
    body.vx += ix * body.inverseMass
    body.vy += iy * body.inverseMass
    body.spin = (body.spin + cross(rx, ry, ix, iy) * body.inverseInertia) * 0.97
  }

  const contacts: Contact[] = []
  const add = (a: Body | null, b: Body, x: number, y: number, nx: number, ny: number, depth: number) => {
    const contact: Contact = { a, b, x, y, nx, ny, bias: Math.min((Math.max(depth - SLOP, 0) * 0.16) / dt, 260), bounce: 0, push: 0, rub: 0 }
    const [vx, vy] = speedAt(contact)
    const closing = vx * nx + vy * ny
    if (closing < -120) contact.bounce = -closing * BOUNCE
    contacts.push(contact)
  }
  const placed = bodies.map(place)
  placed.forEach((a, i) => {
    for (const [x, y] of a.points) {
      if (y > height) add(null, a.body, x, y, 0, -1, y - height)
      if (y < 0 && a.body.vy < 0) add(null, a.body, x, y, 0, 1, -y)
      if (x < 0) add(null, a.body, x, y, 1, 0, -x)
      if (x > width) add(null, a.body, x, y, -1, 0, x - width)
    }
    for (let j = i + 1; j < placed.length; j++) touching(a, placed[j]!, add)
  })

  for (let pass = 0; pass < PASSES; pass++) for (const contact of contacts) solve(contact)

  for (const body of bodies) {
    body.x += body.vx * dt
    body.y += body.vy * dt
    body.angle += body.spin * dt
    // Nearly still bodies lose their last movement quickly, so the heap comes to rest.
    const calm = Math.hypot(body.vx, body.vy) < 24 && Math.abs(body.spin) < 0.6 ? 0.95 : 0.9985
    body.vx *= calm
    body.vy *= calm
    body.spin *= calm * 0.998
  }
}

/** Speed of b relative to a where they touch. */
function speedAt({ a, b, x, y }: Contact): Point {
  let vx = b.vx - b.spin * (y - b.y)
  let vy = b.vy + b.spin * (x - b.x)
  if (a) {
    vx -= a.vx - a.spin * (y - a.y)
    vy -= a.vy + a.spin * (x - a.x)
  }
  return [vx, vy]
}

function softness({ a, b, x, y }: Contact, nx: number, ny: number) {
  let sum = b.inverseMass + cross(x - b.x, y - b.y, nx, ny) ** 2 * b.inverseInertia
  if (a) sum += a.inverseMass + cross(x - a.x, y - a.y, nx, ny) ** 2 * a.inverseInertia
  return sum
}

function apply({ a, b, x, y }: Contact, ix: number, iy: number) {
  b.vx += ix * b.inverseMass
  b.vy += iy * b.inverseMass
  b.spin += cross(x - b.x, y - b.y, ix, iy) * b.inverseInertia
  if (!a) return
  a.vx -= ix * a.inverseMass
  a.vy -= iy * a.inverseMass
  a.spin -= cross(x - a.x, y - a.y, ix, iy) * a.inverseInertia
}

function solve(contact: Contact) {
  const { nx, ny } = contact
  let [vx, vy] = speedAt(contact)
  const push = Math.max(contact.push + (Math.max(contact.bias, contact.bounce) - (vx * nx + vy * ny)) / softness(contact, nx, ny), 0)
  apply(contact, nx * (push - contact.push), ny * (push - contact.push))
  contact.push = push

  const tx = -ny
  const ty = nx
  ;[vx, vy] = speedAt(contact)
  const limit = push * FRICTION
  const rub = Math.max(-limit, Math.min(limit, contact.rub - (vx * tx + vy * ty) / softness(contact, tx, ty)))
  apply(contact, tx * (rub - contact.rub), ty * (rub - contact.rub))
  contact.rub = rub
}
