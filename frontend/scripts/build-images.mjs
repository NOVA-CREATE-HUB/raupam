// Builds the optimised artwork in public/images/derived/ from the three
// original PNGs. Run with: npm run images -w frontend
import { mkdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public')
const SRC = path.join(PUBLIC, 'images')
const OUT = path.join(SRC, 'derived')
const EMBLEM = path.join(SRC, '1b.png')
const LOCKUP = path.join(SRC, '2b.png')
const SCENE = path.join(SRC, 'african unity in love.png')

const IVORY = '#F4EFE6'

// ---------------------------------------------------------------- helpers

async function load(file, box) {
  const { data, info } = await sharp(file)
    .extract(box)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  return { data, w: info.width, h: info.height }
}

const toSharp = ({ data, w, h }) => sharp(data, { raw: { width: w, height: h, channels: 4 } })

/** Bounding box of everything that is visibly painted. */
function bounds({ data, w, h }) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (data[(y * w + x) * 4 + 3] > 16) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
  return { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }
}

/** Crop to the visible paint, using alpha only (hidden RGB is ignored). */
async function trim(img) {
  const { data, info } = await toSharp(img)
    .extract(bounds(img))
    .raw()
    .toBuffer({ resolveWithObject: true })
  return { data, w: info.width, h: info.height }
}

/** Erase every connected shape that lies completely inside `box`. */
function eraseShapesInside({ data, w, h }, box) {
  const seen = new Uint8Array(w * h)
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || data[start * 4 + 3] === 0) continue
    const shape = [start]
    seen[start] = 1
    let inside = true
    for (let i = 0; i < shape.length; i++) {
      const p = shape[i]
      const x = p % w
      const y = (p - x) / w
      if (x < box.x0 || x > box.x1 || y < box.y0 || y > box.y1) inside = false
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx
          const ny = y + dy
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue
          const n = ny * w + nx
          if (!seen[n] && data[n * 4 + 3] > 0) {
            seen[n] = 1
            shape.push(n)
          }
        }
    }
    if (inside) for (const p of shape) data[p * 4 + 3] = 0
  }
}

/**
 * The cut-outs carry a pale halo from their old white background. Repaint the
 * outer `depth` pixels of each shape with the nearest solid colour further in,
 * and spread that colour into the transparent area so resizing stays clean.
 */
function defringe({ data, w, h }, depth) {
  const n = w * h
  let edge = new Uint8Array(n)
  for (let i = 0; i < n; i++) edge[i] = data[i * 4 + 3] < 250 ? 1 : 0
  for (let pass = 0; pass < depth; pass++) {
    const next = edge.slice()
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x
        if (!edge[i] && (edge[i - 1] || edge[i + 1] || edge[i - w] || edge[i + w])) next[i] = 1
      }
    edge = next
  }
  let front = []
  for (let i = 0; i < n; i++) if (!edge[i]) front.push(i)
  while (front.length) {
    const next = []
    for (const i of front) {
      const x = i % w
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j < 0 || j >= n || !edge[j]) continue
        edge[j] = 0
        data.copyWithin(j * 4, i * 4, i * 4 + 3)
        next.push(j)
      }
    }
    front = next
  }
}

/** Reduce lettering to one flat colour; its shape lives only in the alpha. */
function flatInk({ data }) {
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 0x2b
    data[i + 1] = 0x08
    data[i + 2] = 0x06
  }
}

const written = []
async function save(pipeline, file, dir = OUT) {
  const target = path.join(dir, file)
  const info = await pipeline.toFile(target)
  const { size } = await stat(target)
  written.push({ file, size: `${info.width}x${info.height}`, kb: +(size / 1024).toFixed(1) })
}

// ---------------------------------------------------------- logo artwork

/** Leftover white specks in two narrow gaps of the emblem, in 1b.png pixels. */
const SPECKS = [
  { x0: 1028, y0: 886, x1: 1064, y1: 926 },
  { x0: 1338, y0: 794, x1: 1362, y1: 828 },
  { x0: 640, y0: 794, x1: 664, y1: 828 },
]

/** Emblem pixels without the curved motto (illegible at logo sizes) or halo. */
async function loadEmblem(box) {
  const img = await load(EMBLEM, box)
  const { data, w } = img
  eraseShapesInside(img, {
    x0: 710 - box.left,
    y0: 1105 - box.top,
    x1: 1310 - box.left,
    y1: 1250 - box.top,
  })
  // The RAU-PAM lettering starts below the figures' feet.
  data.fill(0, Math.max(0, 1290 - box.top) * w * 4)
  for (const s of SPECKS)
    for (let y = s.y0; y <= s.y1; y++)
      for (let x = s.x0; x <= s.x1; x++) {
        const i = ((y - box.top) * w + x - box.left) * 4
        const low = Math.min(data[i], data[i + 1], data[i + 2])
        const high = Math.max(data[i], data[i + 1], data[i + 2])
        if (low > 90 && high - low < 45) data[i + 3] = 0
      }
  defringe(img, 1)
  return img
}

/** The brown of the figures and outlines turned to ivory, for dark grounds. The cloth and the map keep their colours. */
function invertBrown({ data, w, h }) {
  const out = Buffer.from(data)
  const ivory = [0xf4, 0xef, 0xe6]
  const unit = (value) => Math.min(1, Math.max(0, value))
  for (let i = 0; i < out.length; i += 4) {
    const [r, g, b] = [out[i], out[i + 1], out[i + 2]]
    // Dark, and not one of the greens.
    const share = unit((100 - Math.max(r, g, b)) / 45) * unit(1 - (g - r - 2) / 12)
    ivory.forEach((value, c) => (out[i + c] = Math.round(out[i + c] * (1 - share) + value * share)))
  }
  return { data: out, w, h }
}

async function emblem() {
  const img = await loadEmblem({ left: 430, top: 380, width: 1140, height: 900 })
  const art = await trim(img)

  for (const width of [160, 480, 960]) {
    let p = toSharp(art).resize({ width, kernel: 'lanczos3' })
    if (width === 160) p = p.sharpen({ sigma: 0.6 })
    await save(p.webp({ quality: 86, alphaQuality: 100, effort: 6 }), `emblem-${width}.webp`)
  }

  const inverse = invertBrown(art)
  for (const width of [160, 480, 960])
    await save(toSharp(inverse).resize({ width, kernel: 'lanczos3' }).webp({ quality: 90, alphaQuality: 100, effort: 6 }), `emblem-inverse-${width}.webp`)

  for (const [size, pad] of [[32, 1], [180, 16]]) {
    const mark = await toSharp(art)
      .resize({ width: size - pad * 2, height: size - pad * 2, fit: 'inside' })
      .sharpen({ sigma: 0.5 })
      .png()
      .toBuffer()
    await save(
      sharp({ create: { width: size, height: size, channels: 3, background: IVORY } })
        .composite([{ input: mark, gravity: 'centre' }])
        .png({ compressionLevel: 9 }),
      `favicon-${size}.png`,
      PUBLIC,
    )
  }
}

async function lettering(file, box, width, name) {
  const img = await load(file, box)
  flatInk(img)
  const art = await trim(img)
  await save(
    toSharp(art).resize({ width, kernel: 'lanczos3' }).webp({ lossless: true, effort: 6 }),
    name,
  )
}

async function lockup() {
  const img = await load(LOCKUP, { left: 260, top: 768, width: 1570, height: 442 })
  defringe(img, 1)
  const art = await trim(img)
  for (const width of [640, 1280])
    await save(
      toSharp(art).resize({ width }).webp({ quality: 86, alphaQuality: 100, effort: 6 }),
      `lockup-${width}.webp`,
    )
}

// --------------------------------------------------------- emblem layers

// Traced outlines in 1b.png pixels. Where a shape borders empty space the line
// runs loosely outside it; where it borders another shape it follows the edge.
const FIGURE_LEFT = [
  [648, 519], [655, 528], [661, 534], [669, 541], [670, 550], [672, 560], [673, 570], [672, 578],
  [670, 586], [671, 592], [675, 600], [681, 608], [685, 616], [687, 622], [685, 628], [683, 634],
  [683, 642], [685, 648], [685, 655], [682, 661], [679, 668], [676, 677], [670, 688], [660, 692],
  [650, 694], [632, 694], [622, 692], [620, 696], [618, 710], [618, 720], [619, 730], [622, 742],
  [627, 756], [633, 770], [640, 783], [647, 796], [650, 803], [657, 813], [664, 826], [684, 858],
  [712, 900], [740, 922], [745, 924], [760, 918], [780, 909], [800, 899], [816, 890], [825, 885],
  [840, 877], [860, 864], [880, 852], [889, 846], [895, 838], [918, 817], [926, 805], [933, 784],
  [934, 768], [937, 760], [938, 750], [941, 738], [948, 727], [960, 719], [974, 712], [984, 710],
  [992, 711], [998, 720], [1009, 721], [1007, 724], [996, 729], [1000, 733], [1003, 736],
  [1013, 741], [1016, 744], [998, 754], [1012, 765], [1018, 769], [1020, 773], [1036, 774],
  [1044, 778], [1045, 786], [1027, 787], [1025, 794], [1010, 801], [1003, 810], [1000, 817],
  [998, 828], [997, 836], [996, 842], [993, 848], [987, 855], [980, 861], [972, 866], [962, 877],
  [944, 889], [936, 894], [930, 900], [920, 908], [900, 926], [884, 941], [872, 949], [860, 960], [840, 977],
  [830, 986], [821, 993], [806, 1010], [790, 1022], [740, 1052], [718, 1066], [718, 1275], [440, 1275],
  [440, 470], [600, 470], [640, 508],
]
const FIGURE_RIGHT = [
  [1355, 519], [1348, 530], [1342, 534], [1337, 540], [1335, 552], [1330, 566], [1329, 584],
  [1328, 596], [1323, 604], [1316, 616], [1315, 624], [1319, 633], [1319, 642], [1320, 652],
  [1322, 660], [1327, 672], [1330, 684], [1336, 689], [1350, 692], [1368, 692], [1376, 692],
  [1381, 695], [1385, 706], [1386, 720], [1385, 734], [1380, 748], [1373, 762], [1366, 778],
  [1356, 798], [1350, 806], [1341, 820], [1327, 845], [1318, 860], [1306, 880], [1290, 897],
  [1264, 922], [1256, 924], [1242, 919],
  [1230, 914], [1210, 905], [1189, 893], [1170, 885], [1150, 875], [1136, 867], [1122, 858],
  [1112, 851], [1101, 844], [1086, 834], [1072, 826], [1064, 820], [1056, 804], [1054, 796],
  [1054, 778], [1058, 772], [1060, 760], [1057, 748], [1052, 736], [1040, 726], [1024, 716],
  [1012, 712], [1004, 715], [998, 721], [985, 740], [985, 800], [997, 814], [997, 836],
  [1001, 846], [1010, 856], [1020, 864], [1036, 872], [1048, 881], [1052, 885], [1063, 893],
  [1072, 902], [1090, 919], [1112, 939], [1126, 951], [1140, 964], [1160, 979], [1170, 988],
  [1180, 998], [1205, 1021], [1250, 1050], [1290, 1078], [1245, 1086], [1245, 1275], [1565, 1275],
  [1565, 400], [1400, 470], [1362, 510],
]
const CONTINENT = [
  [857, 710], [856, 700], [857, 692], [862, 680], [870, 670], [880, 660], [882, 654], [886, 646],
  [896, 636], [902, 631], [908, 634], [920, 633], [930, 629], [946, 628], [960, 627], [966, 629],
  [970, 633], [975, 640], [1000, 640], [1020, 645], [1045, 648], [1053, 652], [1057, 656],
  [1061, 659], [1064, 663], [1072, 680], [1087, 705], [1105, 727], [1137, 725], [1137, 747],
  [1112, 777], [1092, 797], [1094, 832], [1098, 836], [1108, 823], [1116, 823], [1122, 833],
  [1120, 842], [1119, 850], [1114, 856], [1100, 870], [1057, 893], [1048, 904], [1040, 911],
  [1031, 918], [1024, 924], [1005, 932], [988, 927], [978, 900], [968, 870], [955, 800],
  [936, 768], [900, 782], [880, 776], [860, 757], [843, 735], [848, 715],
]

const LAYER_BOX = { left: 432, top: 256, width: 1140, height: 1140 }
const LAYER_SIZE = 1000
/** Bottom to top. Each layer runs on a few pixels beneath those above it. */
const LAYERS = [
  { name: 'layer-cloth', outline: null },
  { name: 'layer-continent', outline: CONTINENT },
  { name: 'layer-figure-left', outline: FIGURE_LEFT },
  { name: 'layer-figure-right', outline: FIGURE_RIGHT },
]

async function fillPolygon(points, box) {
  const d = points.map(([x, y]) => `${x - box.left + 0.5},${y - box.top + 0.5}`).join(' ')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${box.width}" height="${box.height}"><polygon points="${d}"/></svg>`
  return sharp(Buffer.from(svg)).ensureAlpha().extractChannel(3).raw().toBuffer()
}

/**
 * The figures and the map hide parts of the cloth, which would show as holes once the layers move
 * apart. Each hole is closed with the cloth's own weave: a clip, how far to turn the cloth, and
 * which of its points lands where. Positions are in the finished 1000 x 1000 layer.
 */
const turn = (degrees, [fromX, fromY], [toX, toY]) => {
  const c = Math.cos((degrees * Math.PI) / 180)
  const s = Math.sin((degrees * Math.PI) / 180)
  return [c, s, -s, c, toX - c * fromX + s * fromY, toY - s * fromX - c * fromY].join(' ')
}
const CLOTH_PATCHES = [
  ['M203 222C170 262 146 330 148 398L250 398 250 222Z', turn(29, [184, 468], [163, 316])],
  ['M800 222C832 262 856 330 854 398L750 398 750 222Z', turn(-29, [816, 468], [838, 316])],
  ['M412 280 500 270 500 310 478 332 452 358 438 369 412 384Z', turn(-33.7, [346, 401], [450, 352])],
  ['M370 300 426 300 426 382 410 390 385 398 370 402Z', turn(-18.7, [346, 401], [398, 386])],
  ['M271 586 398 515 446 558 340 651Z', '1.0386 -0.1265 0.2477 1.0852 -90.2 44.6'],
  ['M728 586 602 521 551 559 655 651Z', '1.0692 0.0938 -0.3062 1.0574 59.8 -41.7'],
]
/** Slivers left along the edges of the faces and the arms. */
const CLOTH_SLIVERS = ['M176 214 196 214 200 226 190 240 176 240Z', 'M824 214 806 214 801 226 811 240 824 240Z', 'M596 496 604 496 605 520 596 524Z']

async function mendCloth(layer) {
  const svg = (inside) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${LAYER_SIZE}" height="${LAYER_SIZE}">${inside}</svg>`)
  const cloth = await sharp(layer)
    .composite([{ input: svg(CLOTH_SLIVERS.map((d) => `<path d="${d}"/>`).join('')), blend: 'dest-out' }])
    .png()
    .toBuffer()
  const href = `data:image/png;base64,${cloth.toString('base64')}`
  const patches = CLOTH_PATCHES.map(
    ([d, matrix], i) => `<clipPath id="p${i}"><path d="${d}"/></clipPath><g clip-path="url(#p${i})"><image xlink:href="${href}" width="${LAYER_SIZE}" height="${LAYER_SIZE}" transform="matrix(${matrix})"/></g>`,
  )
  return sharp(svg(patches.join('')), { unlimited: true }).composite([{ input: cloth }])
}

/** Give each painted pixel the number of the layer it belongs to (from 1). */
async function splitLayers({ data, w, h }, box) {
  const n = w * h
  const label = new Uint8Array(n)
  const [, continent, left, right] = await Promise.all(
    LAYERS.map((l) => l.outline && fillPolygon(l.outline, box)),
  )
  for (let i = 0; i < n; i++)
    if (data[i * 4 + 3] > 0)
      label[i] = left[i] > 127 ? 3 : right[i] > 127 ? 4 : continent[i] > 127 ? 2 : 1
  absorbScraps(label, w)
  return label
}

/** Hand tiny loose pieces of a layer to the layer they touch, or drop them. */
function absorbScraps(label, w) {
  const seen = new Uint8Array(label.length)
  for (let start = 0; start < label.length; start++) {
    if (seen[start] || !label[start]) continue
    const own = label[start]
    const piece = [start]
    const touching = [0, 0, 0, 0, 0]
    seen[start] = 1
    for (let k = 0; k < piece.length; k++)
      for (const j of [piece[k] - 1, piece[k] + 1, piece[k] - w, piece[k] + w]) {
        if (label[j] !== own) touching[label[j] ?? 0]++
        else if (!seen[j]) {
          seen[j] = 1
          piece.push(j)
        }
      }
    if (piece.length > 180) continue
    touching[0] = 0
    const heir = touching.indexOf(Math.max(...touching))
    for (const i of piece) label[i] = heir
  }
}

async function emblemLayers() {
  const img = await loadEmblem(LAYER_BOX)
  const { data, w, h } = img
  const label = await splitLayers(img, LAYER_BOX)

  await Promise.all(
    LAYERS.map(async ({ name }, index) => {
      const own = index + 1
      const layer = Buffer.from(data)
      const solid = new Uint8Array(w * h)
      let front = []
      for (let i = 0; i < w * h; i++) {
        if (label[i] !== own) layer[i * 4 + 3] = 0
        // Pixels against a higher layer are tinted by it: colour them afresh.
        else if ([i - 1, i + 1, i - w, i + w].every((j) => !(label[j] > own))) {
          solid[i] = 1
          front.push(i)
        }
      }
      // Run the colours on under the layers above, so no seam opens on scaling.
      for (let step = 0; step < 3; step++) {
        const next = []
        for (const i of front)
          for (const j of [i - 1, i + 1, i - w, i + w])
            if (!solid[j] && label[j] >= own) {
              solid[j] = 1
              layer.copyWithin(j * 4, i * 4, i * 4 + 3)
              layer[j * 4 + 3] = data[j * 4 + 3]
              next.push(j)
            }
        front = next
      }
      const sized = toSharp({ data: layer, w, h }).resize({ width: LAYER_SIZE })
      const finished = name === 'layer-cloth' ? await mendCloth(await sized.png().toBuffer()) : sized
      await save(finished.webp({ quality: 88, alphaQuality: 100, effort: 6 }), `${name}.webp`)
    }),
  )
}

// ---------------------------------------------------------------- mural

/** The street around the wall, without the strip of pavement that carries the generator's mark. */
const STREET = { left: 0, top: 0, width: 2752, height: 1366 }
const MURAL = { left: 510, top: 117, width: 1762, height: 1208 }

// Pixel boxes in the 2752x1536 scene. All stay clear of the bottom-right corner.
const DETAILS = {
  'detail-hands': { left: 950, top: 520, width: 840, height: 420 },
  'detail-cloth': { left: 1000, top: 172, width: 780, height: 390 },
  'detail-continent': { left: 1120, top: 425, width: 500, height: 500 },
  'detail-figure-left': { left: 590, top: 262, width: 600, height: 840 },
  'detail-figure-right': { left: 1580, top: 262, width: 600, height: 840 },
  'detail-weave': { left: 1098, top: 745, width: 555, height: 370 },
  'detail-wall': { left: 1915, top: 1010, width: 420, height: 315 },
}

async function mural() {
  const crop = (box) => sharp(SCENE).extract(box).removeAlpha()

  for (const [width, quality] of [[640, 78], [1024, 76], [1600, 76]])
    await save(crop(MURAL).resize({ width }).webp({ quality, effort: 6 }), `mural-${width}.webp`)

  for (const [width, quality] of [[960, 76], [1920, 70], [2752, 66]])
    await save(
      crop(STREET).resize({ width }).webp({ quality, effort: 6 }),
      `scene-${width}.webp`,
    )

  for (const [name, box] of Object.entries(DETAILS))
    await save(crop(box).webp({ quality: 88, effort: 6 }), `${name}.webp`)

  await save(
    crop({ left: 496, top: 164, width: 1812, height: 951 })
      .resize(1200, 630)
      .jpeg({ quality: 86, mozjpeg: true }),
    'social-card.jpg',
  )
}

// --------------------------------------------------------------- covers

const INKS = { brown: '#2C0605', rust: '#AB421C', orange: '#E37C03', sun: '#FBAB05', leaf: '#2B6332', gold: '#E1B44B', linen: '#F4EFE6' }
const COVER = { w: 1500, h: 1000 }
const drawing = (inside, { w, h } = COVER) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}">${inside}</svg>`)
const box = (x, y, w, h, colour) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${colour}"/>`

/** The emblem's map on its own, cut as one flat shape. The part behind the hands is filled in. */
async function mapCover() {
  const layer = await sharp(path.join(OUT, 'layer-continent.webp')).png().toBuffer()
  const whole = drawing(
    `<image xlink:href="data:image/png;base64,${layer.toString('base64')}" width="1000" height="1000"/>
     <path d="M441 442 444 424 452 410 478 398 510 397 535 408 550 426 555 448 551 474 558 490 573 503 572 516 560 527 552 534 546 552 520 543 500 560 482 545 474 526 479 508 477 494 469 477 463 464 465 448 453 446Z"/>
     <path d="M589 517 600 523 596 541 589 552 583 548 584 531Z"/>`,
    { w: 1000, h: 1000 },
  )
  // Enlarged as a soft mask and then hardened, which leaves a clean edge at any size.
  const small = await sharp(whole).extract({ left: 340, top: 300, width: 310, height: 310 }).extractChannel(3).png().toBuffer()
  const mask = await sharp(small)
    .resize({ width: 1130, kernel: 'cubic' })
    .blur(6)
    .linear(9, -1420)
    .extractChannel(0)
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width, height } = mask.info
  const map = await sharp({ create: { width, height, channels: 3, background: INKS.gold } })
    .joinChannel(mask.data, { raw: { width, height, channels: 1 } })
    .png()
    .toBuffer()
  return sharp(drawing(box(0, 0, COVER.w, COVER.h, INKS.leaf))).composite([{ input: await sharp(map).trim().resize({ height: 840 }).toBuffer(), gravity: 'centre' }])
}

/** One long table seen from above, under a woven runner. One seat is still free. */
function tableCover() {
  const step = 25
  const zigzag = (x, y, colour) => `<path fill="none" stroke="${colour}" stroke-width="13" d="M${x} ${y}${Array.from({ length: 8 }, (_, i) => `l${step} ${i % 2 ? 40 : -40}`).join('')}"/>`
  const runner = Array.from({ length: 8 }, (_, i) => {
    const x = -50 + i * 200
    return i % 2
      ? box(x, 430, 200, 140, INKS.leaf) + zigzag(x, 500, INKS.sun) + zigzag(x, 540, INKS.sun)
      : box(x, 430, 200, 140, INKS.sun) + [0, 1, 2, 3].map((n) => box(x + 14 + n * 48, 430, 24, 140, n % 2 ? INKS.rust : INKS.brown)).join('')
  }).join('')
  const seats = Array.from({ length: 6 }, (_, i) => [110 + i * 236, 185] ).flatMap(([x, y], i) => [box(x, y, 104, 104, i === 3 ? INKS.sun : INKS.brown), box(x, 711, 104, 104, INKS.brown)])
  return sharp(drawing(box(0, 0, COVER.w, COVER.h, INKS.rust) + seats.join('') + box(0, 345, COVER.w, 310, INKS.brown) + runner))
}

/** Two chairs of the same height, facing each other. */
function chairsCover() {
  const chair = `<path fill="none" stroke="${INKS.brown}" stroke-width="34" stroke-linejoin="miter" d="M0 0 38 340 330 340M38 340 10 700M310 340 340 700M24 520H326"/>`
  return sharp(
    drawing(
      box(0, 0, COVER.w, COVER.h, INKS.sun) + box(0, 830, COVER.w, 170, INKS.rust) +
        `<g transform="translate(270 128)">${chair}</g><g transform="translate(1230 128) scale(-1 1)">${chair}</g>`,
    ),
  )
}

/** The six colours measured from the emblem, side by side. */
function coloursCover() {
  let x = 0
  const bands = [[INKS.brown, 470], [INKS.rust, 330], [INKS.leaf, 280], [INKS.sun, 190], [INKS.orange, 130], [INKS.gold, 100]]
  return sharp(drawing(bands.map(([colour, width]) => box((x += width) - width, 0, width, COVER.h, colour)).join('')))
}

async function covers() {
  const drawn = { 'cover-map': await mapCover(), 'cover-table': tableCover(), 'cover-chairs': chairsCover(), 'cover-colours': coloursCover() }
  for (const [name, image] of Object.entries(drawn)) await save(image.webp({ quality: 90, effort: 6 }), `${name}.webp`)
}

// --------------------------------------------------------------- sketch

/** The painted rectangle inside the MURAL crop (its last row and column too). */
const PAINT = { x0: 39, y0: 38, x1: 1721, y1: 1169 }

/** Plain stretches of the real wall, in scene pixels, to weave new brick from. */
const BRICK = [
  { x0: 1130, y0: 109, x1: 1930, y1: 152 },
  { x0: 2060, y0: 112, x1: 2330, y1: 155 },
  { x0: 2236, y0: 160, x1: 2325, y1: 330 },
]

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)
const ramp = (v, from, to) => clamp01((v - from) / (to - from))

function seeded(seed) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Gaussian blur of one float channel. */
function blur(src, w, h, sigma) {
  const r = Math.ceil(sigma * 2.5)
  const kernel = Float32Array.from({ length: 2 * r + 1 }, (_, i) =>
    Math.exp(-((i - r) ** 2) / (2 * sigma * sigma)),
  )
  const total = kernel.reduce((a, b) => a + b)
  const pass = (from, step, count, lineStep, lines) => {
    const to = new Float32Array(from.length)
    for (let line = 0; line < lines; line++)
      for (let i = 0; i < count; i++) {
        let sum = 0
        for (let k = -r; k <= r; k++) {
          const j = i + k < 0 ? 0 : i + k >= count ? count - 1 : i + k
          sum += from[line * lineStep + j * step] * kernel[k + r]
        }
        to[line * lineStep + i * step] = sum / total
      }
    return to
  }
  return pass(pass(src, 1, w, w, h), w, h, 1, w)
}

/** Smooth noise of roughly unit strength. */
function noise(w, h, sigma, seed) {
  const next = seeded(seed)
  const n = blur(Float32Array.from({ length: w * h }, () => next() - 0.5), w, h, sigma)
  let power = 0
  for (const v of n) power += v * v
  const scale = 1 / Math.sqrt(power / n.length)
  return n.map((v) => v * scale)
}

/** Clear every marked patch smaller than `least` pixels (cracks in the paint). */
function dropSpecks(marks, w, least) {
  const seen = new Uint8Array(marks.length)
  for (let start = 0; start < marks.length; start++) {
    if (seen[start] || !marks[start]) continue
    const patch = [start]
    seen[start] = 1
    for (let k = 0; k < patch.length; k++)
      for (const row of [-w, 0, w])
        for (let j = patch[k] + row - 1; j <= patch[k] + row + 1; j++)
          if (marks[j] && !seen[j]) {
            seen[j] = 1
            patch.push(j)
          }
    if (patch.length < least) for (const i of patch) marks[i] = 0
  }
}

/** Cover w by h with brick, quilted from patches of the real wall (RGB floats). */
async function layBrick(w, h) {
  const { data, info } = await sharp(SCENE)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const SIZE = 40
  const LAP = 12
  const STEP = SIZE - LAP
  const next = seeded(7)
  const out = new Float32Array(w * h * 3)
  const pixel = (x, y) => (y * info.width + x) * 3
  const totals = BRICK.map((b) => (b.x1 - b.x0 - SIZE) * (b.y1 - b.y0 - SIZE + 1))
  const sum = totals.reduce((a, b) => a + b)
  const candidate = () => {
    let t = next() * sum
    let k = 0
    while (t > totals[k]) t -= totals[k++]
    const b = BRICK[k]
    return {
      x: b.x0 + Math.floor(next() * (b.x1 - b.x0 - SIZE)),
      y: b.y0 + Math.floor(next() * (b.y1 - b.y0 - SIZE + 1)),
    }
  }
  for (let ty = 0; ty < h; ty += STEP)
    for (let tx = 0; tx < w; tx += STEP) {
      let best = null
      let least = Infinity
      for (let c = 0; c < 160; c++) {
        const s = candidate()
        let cost = 0
        for (let y = 0; y < SIZE && cost < least; y += 1)
          for (let x = 0; x < SIZE; x += 2) {
            if (!((tx && x < LAP) || (ty && y < LAP)) || tx + x >= w || ty + y >= h) continue
            const o = ((ty + y) * w + tx + x) * 3
            const i = pixel(s.x + x, s.y + y)
            cost += (out[o] - data[i]) ** 2 + (out[o + 1] - data[i + 1]) ** 2
          }
        if (cost < least) {
          least = cost
          best = s
        }
      }
      for (let y = 0; y < SIZE && ty + y < h; y++)
        for (let x = 0; x < SIZE && tx + x < w; x++) {
          const o = ((ty + y) * w + tx + x) * 3
          const i = pixel(best.x + x, best.y + y)
          const mix =
            (tx ? ramp(x, LAP / 2 - 2, LAP / 2 + 2) : 1) * (ty ? ramp(y, LAP / 2 - 2, LAP / 2 + 2) : 1)
          for (let c = 0; c < 3; c++) out[o + c] += (data[i + c] - out[o + c]) * mix
        }
    }
  return out
}

/**
 * The mural before the paint: the same wall, with the design drawn in charcoal
 * over a red chalk grid on a thin lime wash. Outside the painted rectangle every
 * pixel is the photograph's own, so it lines up with mural-*.webp exactly.
 */
async function drawSketch() {
  const { data, info } = await sharp(SCENE)
    .extract(MURAL)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width: w, height: h } = info
  const n = w * h
  const calm = await sharp(SCENE).extract(MURAL).removeAlpha().median(5).raw().toBuffer()

  // Smoothed channels, and the dark shapes: figures, outlines, lettering band.
  const channels = [0, 1, 2].map((c) =>
    blur(Float32Array.from({ length: n }, (_, i) => calm[i * 3 + c]), w, h, 1.4),
  )
  const [red, green, blue] = channels
  const dark = new Float32Array(n)
  for (let i = 0; i < n; i++) dark[i] = red[i] < 62 && green[i] < 34 && blue[i] < 36 ? 1 : 0
  // One long crack at the left edge of the paint is not part of the design.
  const clearCrack = (marks) => {
    for (let y = 780; y < 890; y++) marks.fill(0, y * w, y * w + 165)
  }
  clearCrack(dark)
  dropSpecks(dark, w, 1200)
  const shape = blur(dark, w, h, 1.6)
  const mass = blur(dark, w, h, 7)

  // Everything else worth a line: borders between two colours.
  const detail = new Float32Array(n)
  const slope = new Float32Array(n)
  const angle = new Uint8Array(n)
  for (let y = 2; y < h - 2; y++)
    for (let x = 2; x < w - 2; x++) {
      const i = y * w + x
      for (const ch of channels) {
        const gx = ch[i + 1] - ch[i - 1]
        const gy = ch[i + w] - ch[i - w]
        const g = Math.hypot(gx, gy)
        if (g > slope[i]) {
          slope[i] = g
          angle[i] = Math.round(((Math.atan2(gy, gx) + Math.PI) / Math.PI) * 4) % 4
        }
      }
    }
  const across = [1, w + 1, w, w - 1]
  for (let i = 2 * w; i < n - 2 * w; i++) {
    const step = across[angle[i]]
    if (slope[i] >= slope[i - step] && slope[i] > slope[i + step] && shape[i] < 0.06)
      detail[i] = ramp(slope[i], 9, 26)
  }
  dropSpecks(detail, w, 26)
  clearCrack(detail)
  const fine = blur(detail, w, h, 0.9)

  const brick = await layBrick(PAINT.x1 - PAINT.x0 + 1, PAINT.y1 - PAINT.y0 + 1)
  const bw = PAINT.x1 - PAINT.x0 + 1
  const bh = PAINT.y1 - PAINT.y0 + 1
  const tone = Float32Array.from({ length: bw * bh }, (_, i) =>
    0.3 * brick[i * 3] + 0.59 * brick[i * 3 + 1] + 0.11 * brick[i * 3 + 2],
  )
  const level = blur(tone, bw, bh, 22)

  const grain = noise(w, h, 0.8, 11)
  const pressure = noise(w, h, 26, 12)
  const swayX = noise(w, h, 34, 13)
  const swayY = noise(w, h, 34, 14)
  const wash = noise(w, h, 60, 15)

  // A line where `shape` crosses one half, read a little off its true place.
  const contour = (x, y, dx, dy, width) => {
    const px = Math.min(w - 1, Math.max(0, Math.round(x + dx)))
    const py = Math.min(h - 1, Math.max(0, Math.round(y + dy)))
    return Math.exp(-(((shape[py * w + px] - 0.5) / width) ** 2))
  }
  const centreX = (550 + 2230) / 2 - MURAL.left

  const out = Buffer.from(data)
  for (let y = PAINT.y0; y <= PAINT.y1; y++)
    for (let x = PAINT.x0; x <= PAINT.x1; x++) {
      const i = y * w + x
      const b = (y - PAINT.y0) * bw + x - PAINT.x0
      const relief = tone[b] - level[b]
      const base = 198 + relief * 0.95 + (level[b] - 105) * 0.06 + wash[i] * 5
      const tint = 0.34
      // Dry charcoal and chalk skip over the mortar and the rough of the brick.
      const tooth = clamp01(0.93 + grain[i] * 0.13 + relief * 0.005)
      const press = clamp01(0.92 + pressure[i] * 0.12)

      const main = contour(x, y, swayX[i] * 0.7, swayY[i] * 0.7, 0.44)
      const second = contour(x, y, 3 + swayX[i] * 2.4, -2 + swayY[i] * 2.4, 0.26) * 0.55
      const lines = clamp01(fine[i] * 2.4) * 0.85

      // Diagonal hatching, leaning the way each figure leans.
      const lean = x < centreX ? 1 : -1
      const along = x * 0.64 * lean + y * 0.77 + swayX[i] * 2.2
      const wave = Math.abs((((along / 8.5) % 1) + 1) % 1 - 0.5) * 2
      const hatch =
        ramp(wave, 0.42, 0.8) * ramp(mass[i], 0.72, 0.95) * clamp01(0.7 + pressure[i] * 0.17)
      const smudge = ramp(mass[i], 0.3, 1) * 0.36

      const ink = clamp01(
        1 - (1 - main * press) * (1 - second) * (1 - lines * press) * (1 - hatch) ,
      ) * tooth
      const coal = 1 - (1 - ink) * (1 - smudge)

      // Snapped lines of red chalk: the grid a mural is scaled up on.
      const gx = Math.abs((((x - centreX) % 140) + 210) % 140 - 70)
      const gy = Math.abs(((y - PAINT.y0) % 140 + 70) % 140 - 70)
      const chalk = ramp(Math.min(gx, gy), 2.1, 0.8) * clamp01(0.5 + grain[i] * 0.3 + pressure[i] * 0.15)

      for (let c = 0; c < 3; c++) {
        const warm = [9, 1, -12][c]
        let v = base + warm + (brick[b * 3 + c] - tone[b]) * tint
        v += ([168, 74, 48][c] - v) * chalk * 0.7
        v += ([30, 25, 23][c] - v) * coal
        out[i * 3 + c] = Math.max(0, Math.min(255, Math.round(v)))
      }
    }
  return sharp(out, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer()
}

async function sketch() {
  const drawing = await drawSketch()
  for (const [width, quality] of [[640, 72], [1024, 68], [1600, 60]])
    await save(sharp(drawing).resize({ width }).webp({ quality, effort: 6 }), `sketch-${width}.webp`)
}

// ------------------------------------------------ photographs for the join page

/**
 * One for each way to join, from scripts/photos (see docs/ASSETS.md for who took them). All are
 * printed in the same warm black and white, so that the kente is the only colour. The form lies
 * over the left, so the one whose subject stood there is turned round.
 */
async function joinPhotos() {
  for (const name of ['chapter', 'academy', 'fund', 'policy']) {
    const source = sharp(path.join(path.dirname(fileURLToPath(import.meta.url)), 'photos', `join-${name}.jpg`))
    // Cut on the right, so that the hands stand further into the half that the form leaves free.
    if (name === 'fund') source.extract({ left: 0, top: 0, width: 2060, height: 1633 })
    const photo = source.greyscale().normalise({ lower: 0.5, upper: 99.5 })
    const print = await (name === 'policy' ? photo.flop() : photo).toColourspace('srgb').tint({ r: 250, g: 240, b: 228 }).png().toBuffer()
    for (const [width, quality] of [[800, 74], [1920, 72]])
      await save(sharp(print).resize({ width }).webp({ quality, effort: 6 }), `join-${name}-${width}.webp`)
  }
}

await mkdir(OUT, { recursive: true })
await Promise.all([
  emblem(),
  emblemLayers().then(covers),
  lettering(EMBLEM, { left: 310, top: 1320, width: 1370, height: 300 }, 800, 'wordmark.webp'),
  lettering(LOCKUP, { left: 840, top: 860, width: 990, height: 240 }, 1200, 'lockup-text.webp'),
  lockup(),
  mural(),
  sketch(),
  joinPhotos(),
])
console.table(written.sort((a, b) => a.file.localeCompare(b.file)))
