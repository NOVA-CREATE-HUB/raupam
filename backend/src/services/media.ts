import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import { listAll, type Media, type Store } from '../store/types.js'
import { isSettingKey, SETTING_TITLES } from './settings.js'

const MAX_WIDTH = 2400
const MAX_HEIGHT = 16_383 // The WebP format holds nothing taller.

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
  // iPhone photos (HEIC) use the same container as MP4, but browsers cannot show them.
  if (ascii(4, 8) === 'ftyp' && !/^(hei|hev|mif1|msf1|avis)/.test(ascii(8, 12))) return { kind: 'video', mime: 'video/mp4', extension: 'mp4' }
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
      .resize({ width: MAX_WIDTH, height: MAX_HEIGHT, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true })
    return { ...file, data, size: info.size, width: info.width, height: info.height }
  } catch {
    return null
  }
}

/**
 * Names every place that shows a file. It looks for the stored file name, which is a random UUID,
 * so it also finds the address inside Markdown, page sections and site settings.
 */
export async function findUses(store: Store, { path }: Media): Promise<string[]> {
  const mentions = (value: unknown) => JSON.stringify(value).includes(path)
  const [items, { rows: settings }] = await Promise.all([
    listAll(store, 'content_items', { order: [{ column: 'id', ascending: true }] }),
    store.list('site_settings'),
  ])
  return [
    ...items.filter(mentions).map((item) => `“${item.title}”`),
    ...settings.filter((row) => mentions(row.value)).map((row) => `the ${isSettingKey(row.key) ? SETTING_TITLES[row.key] : row.key} settings`),
  ]
}
