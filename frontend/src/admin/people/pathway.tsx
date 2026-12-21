import { ShieldAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { ACADEMY_TRACKS, FUND_INTERESTS, PATHWAYS, POLICY_REQUESTS, SCHOOL_LEVELS, type Pathway } from '../../../../backend/src/shared/kinds'
import { useSettings } from '../../lib/settings'
import type { Submission } from '../../lib/types'

/** Short names for the list and the filter. The public wording in Settings > Join can be longer. */
const SHORT: Record<Pathway, string> = {
  chapter: 'Chapter',
  academy: 'Leadership Academy',
  fund: 'Cooperative Fund',
  policy: 'Policy, partnership or press',
}

/** Each pathway has its own mark, so a long list can be scanned. */
const TONE: Record<Pathway, string> = {
  chapter: 'border-accent',
  academy: 'border-gold',
  fund: 'border-leaf',
  policy: 'border-ink',
}

type AnyDetails = Partial<Record<string, unknown>>

export const isPathway = (value: string): value is Pathway => PATHWAYS.includes(value as Pathway)

/** Messages sent before the pathways keep the free category they were sent with. */
export function pathwayOf(message: Pick<Submission, 'category'>): Pathway | null {
  return isPathway(message.category) ? message.category : null
}

/** How the public form names each pathway, for the filter and the message itself. */
export function usePathwayNames() {
  const { join } = useSettings().settings
  return Object.fromEntries(PATHWAYS.map((key) => [key, { short: SHORT[key], full: join.pathways?.[key]?.label || SHORT[key] }])) as Record<Pathway, { short: string; full: string }>
}

/** Someone under 18 who asked to join a chapter. They are never sent marketing. */
export const isMinor = (message: Pick<Submission, 'category' | 'details'>) => pathwayOf(message) === 'chapter' && (message.details as AnyDetails | undefined)?.under_18 === true

/** A small label naming the pathway, or the old category as plain text. */
export function PathwayTag({ message }: { message: Pick<Submission, 'category' | 'details'> }) {
  const pathway = pathwayOf(message)
  if (!pathway) return <span className="min-w-0 truncate">{message.category}</span>
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className={`inline-flex min-w-0 items-center truncate rounded-sm border-l-[3px] bg-neutral-fill px-2 py-0.5 text-xs font-semibold text-neutral ${TONE[pathway]}`}>
        {SHORT[pathway]}
      </span>
      {isMinor(message) && <MinorTag />}
    </span>
  )
}

export function MinorTag() {
  return <span className="inline-flex shrink-0 items-center rounded-sm bg-hold-fill px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-hold">Under 18</span>
}

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
const labelFrom = (options: Record<string, string>, value: unknown) => (typeof value === 'string' && value ? (options[value] ?? value) : '')

/** What the chosen pathway asked for, laid out for reading. Under-18 applicants' guardian details stand apart. */
export function PathwayDetailsBlock({ message }: { message: Submission }) {
  const pathway = pathwayOf(message)
  const details = (message.details ?? {}) as AnyDetails
  if (!pathway) {
    const country = text(details.country)
    return country ? <Facts rows={[['Country', country]]} /> : null
  }

  const rows: [string, ReactNode][] = [['Country', text(details.country)]]
  if (pathway === 'chapter') {
    rows.push(['School or campus', text(details.school)], ['Level', labelFrom(SCHOOL_LEVELS, details.level)], ['Age', details.under_18 === true ? 'Under 18' : '18 or over'])
  } else if (pathway === 'academy') {
    rows.push(['Track', labelFrom(ACADEMY_TRACKS, details.track)], ['Current stage', text(details.stage)])
  } else if (pathway === 'fund') {
    const interests = Array.isArray(details.interests) ? details.interests.map((key) => labelFrom(FUND_INTERESTS, key)).filter(Boolean) : []
    rows.push(['Interested in', interests.join(', ')])
  } else {
    rows.push(['Organisation', text(details.organisation)], ['Request', labelFrom(POLICY_REQUESTS, details.request)])
  }

  return (
    <>
      <Facts rows={rows} />
      {isMinor(message) && <Guardian details={details} />}
    </>
  )
}

const link = 'inline-flex min-h-11 items-center underline decoration-line underline-offset-4 hover:decoration-accent'

function Guardian({ details }: { details: AnyDetails }) {
  const email = text(details.guardian_email)
  const agreed = details.guardian_consent === true
  return (
    <section aria-labelledby="guardian-heading" className="mt-5 rounded-md border border-hold/40 bg-hold-fill p-4 text-sm text-ink">
      <h3 id="guardian-heading" className="flex items-center gap-2 font-sans text-sm font-bold text-hold">
        <ShieldAlert size={17} aria-hidden="true" />
        Under 18: parent or guardian
      </h3>
      <p className="mt-1 text-muted">Reply to the applicant with care, copy in the guardian, and never add this person to newsletters or other marketing.</p>
      <dl className="mt-3 grid grid-cols-[7.5rem_1fr] items-center gap-x-4 gap-y-1">
        <dt className="text-muted">Name</dt>
        <dd className="break-words">{text(details.guardian_name) || 'Not given'}</dd>
        <dt className="text-muted">Email</dt>
        <dd>
          {email ? (
            <a href={`mailto:${email}`} className={`break-all ${link}`}>
              {email}
            </a>
          ) : (
            'Not given'
          )}
        </dd>
        <dt className="text-muted">Agreement</dt>
        <dd className="font-semibold">{agreed ? 'The applicant confirmed their guardian agrees' : 'Not confirmed'}</dd>
      </dl>
    </section>
  )
}

function Facts({ rows }: { rows: [string, ReactNode][] }) {
  const shown = rows.filter(([, value]) => value)
  if (!shown.length) return null
  return (
    <dl className="mt-6 grid grid-cols-[8.5rem_1fr] gap-x-4 gap-y-2 rounded-md bg-bg p-4 text-sm">
      {shown.map(([name, value]) => (
        <div key={name} className="contents">
          <dt className="text-muted">{name}</dt>
          <dd className="break-words">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
