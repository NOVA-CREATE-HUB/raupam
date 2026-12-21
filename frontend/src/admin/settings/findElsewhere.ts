import type { AdminSettings } from '../../lib/types'
import { SECTIONS, type Section, type SectionKey } from './sections'

/** The sections that hold sentences of their own beside the catalogue. */
const WITH_TEXT: SectionKey[] = ['brand', 'hero', 'rhythm', 'symbol', 'story', 'join', 'navigation', 'notice', 'contact', 'social', 'pictures', 'seo']

/** Makes typed text and stored text alike: no capitals, accents, curly quotes or double spaces. */
export const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .toLowerCase()

const texts = (value: unknown): string[] =>
  typeof value === 'string' ? value.split('\n').filter((line) => line.trim() && !/^(\/|https?:)/.test(line)) : value && typeof value === 'object' ? Object.values(value).flatMap(texts) : []

/** The passage around the match, short enough to recognise at a glance. */
function excerpt(text: string, at: number, length: number) {
  const from = Math.max(0, at - 40)
  const to = Math.min(text.length, at + length + 60)
  const start = from > 0 ? `…${text.slice(from).replace(/^\S*\s/, '').slice(0, to - from)}` : text.slice(0, to)
  return to < text.length ? `${start.replace(/\s\S*$/, '')}…` : start
}

/** People look for a sentence they saw, not for the section it is kept in. */
export function findElsewhere(settings: AdminSettings, search: string): { section: Section; text: string }[] {
  const wanted = plain(search).trim()
  return WITH_TEXT.flatMap((name) => {
    const text = texts(settings[name]).find((each) => plain(each).includes(wanted))
    return text ? [{ section: SECTIONS.find((each) => each.name === name)!, text: excerpt(text, plain(text).indexOf(wanted), wanted.length) }] : []
  })
}
