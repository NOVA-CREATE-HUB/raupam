import type { ReactNode } from 'react'
import type { ApiError } from '../../lib/api'
import { useWords } from '../../lib/settings'
import type { ContentItem, ContentType, Page } from '../../lib/types'
import { useApi } from '../../lib/useApi'
import { Blank, Loading } from '../SectionParts'
import { SiteTextLink } from '../SiteTextLink'

/** Everything published of one kind, in the CMS's order. Pillars go by their number. */
export function usePublished(type: ContentType, limit = 50) {
  const answer = useApi<Page<ContentItem>>(`/content?type=${type}&limit=${limit}`)
  const items = answer.data?.items ?? []
  return { ...answer, items: type === 'pillar' ? [...items].sort((a, b) => numberOf(a) - numberOf(b)) : items }
}

export const numberOf = (item: ContentItem) => Number((item.details as { number?: number }).number ?? 0)

/** Holds a part's place while it loads, and offers another try if it fails. */
export function PartStatus({ error, retry }: { error?: ApiError; retry: () => void }) {
  const words = useWords()
  if (!error)
    return (
      <Loading>
        <div className="frame grid max-w-none gap-10 py-20 lg:grid-cols-12 lg:py-28">
          <Blank className="h-16 max-w-md lg:col-span-5" />
          <div className="grid gap-4 lg:col-span-7">
            <Blank className="h-40" />
            <Blank className="h-6 w-4/5" />
            <Blank className="h-6 w-3/5" />
          </div>
        </div>
      </Loading>
    )
  return (
    <div className="frame flex max-w-none flex-wrap items-center gap-x-6 gap-y-2 border-t py-10" role="alert">
      <p className="text-muted">
        {words('home.error')} {error.message}
      </p>
      <button type="button" onClick={retry} className="min-h-11 text-sm font-semibold underline decoration-accent underline-offset-8">
        {words('home.retry')}
      </button>
    </div>
  )
}

/** A part's heading, with its way onwards beside it on wide screens. */
export function PartHead({ id, title, intro, link, className = '' }: { id: string; title: string; intro?: string; link?: { to: string; label: string }; className?: string }) {
  return (
    <div className={`grid gap-x-10 gap-y-5 lg:grid-cols-12 lg:items-end ${className}`}>
      <h2 id={id} className="text-[clamp(2.5rem,5.4vw,6rem)] leading-[0.95] lg:col-span-7">
        {title}
      </h2>
      {(intro || link?.label) && (
        <div className="flex flex-col items-start gap-3 lg:col-span-4 lg:col-start-9 lg:pb-2">
          {intro && <p className="max-w-md text-lg text-muted">{intro}</p>}
          {link?.label && <SiteTextLink to={link.to}>{link.label}</SiteTextLink>}
        </div>
      )}
    </div>
  )
}

export function List({ items, className = '' }: { items: string[]; className?: string }): ReactNode {
  if (!items.length) return null
  return (
    <ul className={`grid gap-1.5 ${className}`}>
      {items.map((item, index) => (
        <li key={index} className="flex gap-3">
          <span aria-hidden="true" className="mt-[0.6em] size-1.5 shrink-0 bg-accent" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  )
}
