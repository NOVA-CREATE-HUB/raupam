import { formatDate } from '../../lib/content'

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
]
const relative = new Intl.RelativeTimeFormat('en-GB', { numeric: 'auto' })

/** "2 hours ago", and a plain date once it is more than a week old. */
export function timeAgo(iso: string): string {
  const age = Date.now() - new Date(iso).getTime()
  if (age > 7 * 86_400_000) return formatDate(iso)
  for (const [unit, size] of UNITS) if (age >= size) return relative.format(-Math.floor(age / size), unit)
  return 'just now'
}

export function greeting(hour = new Date().getHours()): string {
  if (hour < 5) return 'Good evening'
  if (hour < 12) return 'Good morning'
  return hour < 18 ? 'Good afternoon' : 'Good evening'
}

/** plural(1, 'message') is "1 message"; plural(3, 'message') is "3 messages". */
export const plural = (n: number, word: string) => `${n.toLocaleString('en-GB')} ${word}${n === 1 ? '' : 's'}`
