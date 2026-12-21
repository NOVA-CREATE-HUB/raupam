import type { Media } from '../../lib/types'

export type Kind = Media['kind']
export const ALL_KINDS: Kind[] = ['image', 'video', 'document']
export const KIND_NAMES: Record<Kind, { one: string; many: string }> = {
  image: { one: 'Image', many: 'Images' },
  video: { one: 'Video', many: 'Videos' },
  document: { one: 'PDF', many: 'PDFs' },
}

const MAX_BYTES = 25 * 1024 * 1024
const FORMATS: Record<Kind, { names: string; extensions: string[] }> = {
  image: { names: 'JPG, PNG, WebP, GIF, AVIF', extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'] },
  video: { names: 'MP4, WebM', extensions: ['mp4', 'webm'] },
  document: { names: 'PDF', extensions: ['pdf'] },
}

const extensionOf = (name: string) => name.split(/[?#]/)[0]!.split('.').pop()!.toLowerCase()

/** Works out what a file or address holds from its ending, or returns null when it does not say. */
export const kindOf = (name: string): Kind | null =>
  ALL_KINDS.find((kind) => FORMATS[kind].extensions.includes(extensionOf(name))) ?? null

export const formatNames = (kinds: Kind[]) => kinds.map((kind) => FORMATS[kind].names).join(', ')
export const acceptOf = (kinds: Kind[]) => kinds.flatMap((kind) => FORMATS[kind].extensions.map((ending) => `.${ending}`)).join(',')

/** The server checks again by reading the file. This only saves people a pointless upload. */
export function problemWith(file: File, kinds: Kind[]): string | null {
  const kind = kindOf(file.name)
  if (!kind || !kinds.includes(kind)) return `This type of file is not accepted. Use ${formatNames(kinds)}.`
  if (file.size > MAX_BYTES) return `This file is ${formatSize(file.size)}. The limit is 25 MB.`
  if (file.size === 0) return 'This file is empty.'
  return null
}

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} bytes`
  const kilobytes = bytes / 1024
  return kilobytes < 1024 ? `${Math.round(kilobytes)} KB` : `${(kilobytes / 1024).toFixed(1)} MB`
}

export const fileName = (media: Pick<Media, 'title' | 'path'>) => media.title || media.path

/** What staff type in the search box is looked for in everything written about the file. */
export function filterMedia(items: Media[], { q, kind, folder, kinds }: { q: string; kind: string; folder: string; kinds: Kind[] }) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  return items.filter((item) => {
    const text = [item.title, item.alt, item.credit, item.folder, item.path].join(' ').toLowerCase()
    return (
      kinds.includes(item.kind) &&
      (!kind || item.kind === kind) &&
      (!folder || item.folder === folder) &&
      words.every((word) => text.includes(word))
    )
  })
}

export const foldersOf = (items: Media[]) => [...new Set(items.map((item) => item.folder).filter(Boolean))].sort()
