import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import type { Media } from '../store/types.js'

const MAX_WIDTH = 2400

export type PreparedFile = Pick<Media, 'path' | 'kind' | 'mime' | 'size' | 'width' | 'height'> & { data: Buffer }

/** Identifies a file by its first bytes, because names and browser-supplied types can lie. */
function detect(data: Buffer): { kind: Media['kind']; mime: string; extension: string } | null {
  const ascii = (start: number, end: number) => data.subarray(start, end).toString('latin1')
  if (ascii(0, 5) === '%PDF-') return { kind: 'document', mime: 'application/pdf', extension: 'pdf' }
  if (ascii(0, 4) === '\x1aE\xdf\xa3') return { kind: 'video', mime: 'video/webm', extension: 'webm' }
  const isImage =
    ascii(0, 3) === '\xff\xd8\xff' ||
    ascii(1, 4) === 'PNG' ||
    ascii(0, 4) === 'GIF8' ||
    (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') ||
    ascii(4, 12) === 'ftypavif'
  if (isImage) return { kind: 'image', mime: 'image/webp', extension: 'webp' }
  if (ascii(4, 8) === 'ftyp') return { kind: 'video', mime: 'video/mp4', extension: 'mp4' }
  return null
}

/** Returns null when the file is not an accepted type. Images are resized and re-encoded. */
export async function prepareFile(input: Buffer): Promise<PreparedFile | null> {
  const type = detect(input)
  if (!type) return null
  const file = { path: `${randomUUID()}.${type.extension}`, kind: type.kind, mime: type.mime }
  if (type.kind !== 'image') return { ...file, data: input, size: input.length, width: null, height: null }
  try {
    const { data, info } = await sharp(input, { limitInputPixels: 60_000_000 })
      .rotate()
      .resize({ width: MAX_WIDTH, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true })
    return { ...file, data, size: info.size, width: info.width, height: info.height }
  } catch {
    return null
  }
}
