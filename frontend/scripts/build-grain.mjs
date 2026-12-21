// Draws public/grain.png, the paper texture laid over the public site. It is seeded noise, so the
// file comes out the same every time. Run with: node frontend/scripts/build-grain.mjs
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const SIZE = 160
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'grain.png')

let seed = 20261221
const random = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 4294967296
}

// Black and white specks of random strength: the stylesheet lowers the whole tile to 3%.
const pixels = Buffer.alloc(SIZE * SIZE * 4)
for (let i = 0; i < SIZE * SIZE; i++) {
  pixels.fill(random() < 0.5 ? 0 : 255, i * 4, i * 4 + 3)
  pixels[i * 4 + 3] = Math.round(random() * 255)
}

await sharp(pixels, { raw: { width: SIZE, height: SIZE, channels: 4 } })
  .png({ palette: true, colours: 16, compressionLevel: 9 })
  .toFile(out)
console.log('wrote', out)
