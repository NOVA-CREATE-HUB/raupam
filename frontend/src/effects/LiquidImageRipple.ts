/**
 * The picture is laid on a fine mesh. Each knot of the mesh can be dragged by the
 * pointer, pulls on its neighbours and springs back, so movement travels outwards
 * and dies down, like cloth under water. At rest the mesh is flat and the canvas
 * is the picture itself, so a short crossfade hides the change from one to the other.
 */

const STEP = 1 / 120
const WAVE = 1300 // how fast movement spreads, in knots² per second²
const RETURN = 20
const DRAG = 2.6
const PUSH = 1.7 // how much of the pointer's movement the cloth follows
const LIMIT = 0.09 // furthest a knot may move, as a share of the width
const REST = 0.0009

const VERTEX = `
attribute vec2 spot;
attribute vec3 pull;
varying vec2 at;
varying float shade;
void main() {
  at = vec2(spot.x, 1.0 - spot.y) - pull.xy * vec2(1.0, -1.0);
  shade = pull.z;
  gl_Position = vec4(spot.x * 2.0 - 1.0, 1.0 - spot.y * 2.0, 0.0, 1.0);
}`

const FRAGMENT = `
precision highp float;
uniform sampler2D picture;
varying vec2 at;
varying float shade;
void main() {
  vec4 colour = texture2D(picture, at);
  gl_FragColor = vec4(colour.rgb * (1.0 + clamp(shade, -0.16, 0.16)), colour.a);
}`

export interface Ripple {
  /** Pointer position and movement, as shares of the picture's width and height. */
  stir(x: number, y: number, dx: number, dy: number): void
  /** The pointer has gone: end once the cloth is still. */
  leave(): void
  stop(): void
}

/** The picture drawn as the page draws it, following object-fit and object-position. */
function flatten(image: HTMLImageElement, shown: HTMLImageElement, box: DOMRect, ratio: number, left: number, top: number, across: number, down: number) {
  const canvas = document.createElement('canvas')
  canvas.width = across
  canvas.height = down
  const context = canvas.getContext('2d')
  if (!context) return null
  const { objectFit, objectPosition } = getComputedStyle(shown)
  const { naturalWidth, naturalHeight } = image
  const width = box.width * ratio
  const height = box.height * ratio
  let w = width
  let h = height
  if (objectFit === 'cover' || objectFit === 'contain') {
    const scale = Math[objectFit === 'cover' ? 'max' : 'min'](width / naturalWidth, height / naturalHeight)
    w = naturalWidth * scale
    h = naturalHeight * scale
  }
  const [px, py] = objectPosition.split(' ').map((part) => (part.endsWith('%') ? parseFloat(part) / 100 : 0.5))
  context.imageSmoothingQuality = 'medium'
  // The uncropped picture is itself set on whole pixels, as browsers do.
  const x = box.left * ratio + (width - w) * (px ?? 0.5)
  const y = box.top * ratio + (height - h) * (py ?? 0.5)
  const [x0, y0, x1, y1] = [x, y, x + w, y + h].map(Math.round) as [number, number, number, number]
  context.drawImage(image, x0 - left, y0 - top, x1 - x0, y1 - y0)
  return canvas
}

function build(gl: WebGLRenderingContext, picture: HTMLCanvasElement) {
  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  // Throws if the picture came from another site without permission to read it.
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  return program
}

/** Returns null, leaving the plain picture alone, if this cannot run here. */
export function createRipple(image: HTMLImageElement, shown: HTMLImageElement, onEnd: () => void): Ripple | null {
  const { clientWidth, clientHeight } = shown
  if (!clientWidth || !clientHeight) return null
  const ratio = Math.min(devicePixelRatio || 1, 2600 / clientWidth)
  const canvas = document.createElement('canvas')
  // Browsers paint an image on whole device pixels, so the canvas covers exactly those.
  const box = shown.getBoundingClientRect()
  const left = Math.round(box.left * ratio)
  const top = Math.round(box.top * ratio)
  canvas.width = Math.max(1, Math.round(box.right * ratio) - left)
  canvas.height = Math.max(1, Math.round(box.bottom * ratio) - top)
  canvas.style.cssText = `left:${left / ratio - box.left}px;top:${top / ratio - box.top}px;width:${canvas.width / ratio}px;height:${canvas.height / ratio}px`
  canvas.setAttribute('aria-hidden', 'true')
  canvas.className = 'pointer-events-none absolute max-w-none'
  const picture = flatten(image, shown, box, ratio, left, top, canvas.width, canvas.height)
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false })
  if (!picture || !gl) return null
  const free = () => gl.getExtension('WEBGL_lose_context')?.loseContext()

  let program: WebGLProgram | null = null
  try {
    program = build(gl, picture)
  } catch {
    // Handled below, with the other reasons not to run.
  }
  if (!program) {
    free()
    return null
  }

  const tall = canvas.height / canvas.width
  const nx = 72
  const ny = Math.max(24, Math.min(110, Math.round(nx * tall)))
  const across = nx + 1
  const knots = across * (ny + 1)
  const spots = new Float32Array(knots * 2)
  for (let i = 0; i < knots; i++) {
    spots[i * 2] = (i % across) / nx
    spots[i * 2 + 1] = Math.floor(i / across) / ny
  }
  const corners = new Uint16Array(nx * ny * 6)
  for (let y = 0, k = 0; y < ny; y++) {
    for (let x = 0; x < nx; x++) {
      const a = y * across + x
      corners.set([a, a + 1, a + across, a + 1, a + across + 1, a + across], k)
      k += 6
    }
  }
  const load = (target: number, data: AllowSharedBufferSource) => {
    gl.bindBuffer(target, gl.createBuffer())
    gl.bufferData(target, data, gl.STATIC_DRAW)
  }
  const attribute = (name: string, size: number) => {
    const at = gl.getAttribLocation(program, name)
    gl.enableVertexAttribArray(at)
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, 0, 0)
  }
  load(gl.ELEMENT_ARRAY_BUFFER, corners)
  load(gl.ARRAY_BUFFER, spots)
  attribute('spot', 2)
  const pulls = new Float32Array(knots * 3)
  load(gl.ARRAY_BUFFER, pulls)
  attribute('pull', 3)
  gl.viewport(0, 0, canvas.width, canvas.height)

  // Displacement and speed of every knot, both as a share of the width.
  const ux = new Float32Array(knots)
  const uy = new Float32Array(knots)
  const vx = new Float32Array(knots)
  const vy = new Float32Array(knots)

  function relax(u: Float32Array, v: Float32Array) {
    for (let y = 1; y < ny; y++) {
      for (let i = y * across + 1; i < y * across + nx; i++) {
        const spread = u[i - 1]! + u[i + 1]! + u[i - across]! + u[i + across]! - 4 * u[i]!
        v[i]! += (spread * WAVE - u[i]! * RETURN - v[i]! * DRAG) * STEP
      }
    }
    // The outer knots never move, so the picture's edges stay straight.
    for (let i = 0; i < knots; i++) u[i]! += v[i]! * STEP
  }

  function draw() {
    let most = 0
    for (let y = 1; y < ny; y++) {
      for (let i = y * across + 1; i < y * across + nx; i++) {
        const x = ux[i]!
        const down = uy[i]!
        pulls[i * 3] = x
        pulls[i * 3 + 1] = down / tall
        pulls[i * 3 + 2] = (ux[i - 1]! - ux[i + 1]! + uy[i - across]! - uy[i + across]!) * 7
        most = Math.max(most, Math.abs(x), Math.abs(down))
      }
    }
    gl!.bufferData(gl!.ARRAY_BUFFER, pulls, gl!.DYNAMIC_DRAW)
    gl!.drawElements(gl!.TRIANGLES, corners.length, gl!.UNSIGNED_SHORT, 0)
    return most
  }

  let frame = 0
  let last = 0
  let owed = 0
  let quiet = 0
  let present = true
  let ended = false
  let fade: Animation | null = null

  function tick(time: number) {
    owed += Math.min((time - last) / 1000, 1 / 30)
    last = time
    for (; owed >= STEP; owed -= STEP) {
      relax(ux, vx)
      relax(uy, vy)
    }
    const most = draw()
    quiet = most < REST ? quiet + 1 : 0
    if (quiet < 12) frame = requestAnimationFrame(tick)
    else {
      frame = 0
      if (!present) finish()
    }
  }
  function wake() {
    if (frame || ended) return
    quiet = 0
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  function appear() {
    fade = canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 })
    // Hidden, not removed, so a picture with see-through parts does not show twice.
    fade.onfinish = () => (shown.style.opacity = '0')
  }

  /** Still again: the plain picture is put back under the canvas, which fades. */
  function finish() {
    shown.style.opacity = ''
    fade = canvas.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' })
    fade.onfinish = stop
  }

  function stop() {
    if (ended) return
    ended = true
    if (fade) fade.onfinish = null
    cancelAnimationFrame(frame)
    resized.disconnect()
    canvas.removeEventListener('webglcontextlost', stop)
    shown.style.opacity = ''
    canvas.remove()
    free()
    onEnd()
  }
  const resized = new ResizeObserver(() => {
    if (shown.clientWidth !== clientWidth || shown.clientHeight !== clientHeight) stop()
  })

  draw()
  shown.after(canvas)
  appear()
  canvas.addEventListener('webglcontextlost', stop)
  resized.observe(shown)

  return {
    stir(x, y, dx, dy) {
      const reach = 0.13
      // Fast flicks are held back, so the cloth is never torn.
      const length = Math.hypot(dx, dy * tall)
      const hold = length > 0.05 ? 0.05 / length : 1
      for (let i = 0; i < knots; i++) {
        const sx = spots[i * 2]!
        const sy = spots[i * 2 + 1]!
        const near = ((sx - x) ** 2 + ((sy - y) * tall) ** 2) / (reach * reach)
        if (near > 6 || sx === 0 || sy === 0 || sx === 1 || sy === 1) continue
        const share = Math.exp(-near) * PUSH * 12 * hold
        const room = 1 - Math.min(1, Math.hypot(ux[i]!, uy[i]!) / LIMIT)
        vx[i]! += dx * share * room
        vy[i]! += dy * tall * share * room
      }
      if (!present && !frame && fade) {
        // Stirred again while fading out.
        fade.onfinish = null
        fade.cancel()
        appear()
      }
      present = true
      wake()
    },
    leave() {
      present = false
      wake()
    },
    stop,
  }
}
