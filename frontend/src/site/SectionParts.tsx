import type { ReactNode } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import type { ApiError } from '../lib/api'
import type { Category, ContentItem, ContentType, Page } from '../lib/types'
import { useWords } from '../lib/settings'
import { useApi } from '../lib/useApi'

const LIMIT = 200

/** Everything published of one type, with the categories in use and the one chosen in the address. */
export function useCollection(type: ContentType) {
  const list = useApi<Page<ContentItem>>(`/content?type=${type}&limit=${LIMIT}`)
  const categories = useApi<Page<Category> | Category[]>('/categories')
  const [params] = useSearchParams()
  const chosen = params.get('category') ?? ''
  const all = list.data?.items ?? []

  // Counted here because the API counts every type together.
  const known = Array.isArray(categories.data) ? categories.data : (categories.data?.items ?? [])
  const filters = known
    .map(({ slug, name }) => ({ slug, name, count: all.filter((item) => inCategory(item, slug)).length }))
    .filter(({ count }) => count > 0)

  return {
    all,
    items: chosen ? all.filter((item) => inCategory(item, chosen)) : all,
    chosen,
    filters,
    loading: list.loading,
    error: list.error,
    reload: list.reload,
    hidden: Math.max(0, (list.data?.count ?? 0) - all.length),
  }
}

export type Collection = ReturnType<typeof useCollection>

const inCategory = (item: ContentItem, slug: string) => item.categories.some((category) => category.slug === slug)

/** Links, so that every filter has its own address and works with the keyboard and the back button. */
export function FilterNav({ collection, label }: { collection: Collection; label: string }) {
  const { pathname } = useLocation()
  const { filters, chosen, all } = collection
  const words = useWords()
  if (collection.error || (filters.length < 2 && !chosen)) return null
  const tabs = [{ slug: '', name: words('item.all'), count: all.length }, ...filters]
  return (
    <nav aria-label={label}>
      <ul className="flex flex-wrap gap-y-1">
        {tabs.map(({ slug, name, count }) => {
          const active = slug === chosen
          return (
            <li key={slug}>
              <Link
                to={slug ? `${pathname}?category=${slug}` : pathname}
                replace
                aria-current={active ? 'true' : undefined}
                className={`group flex min-h-11 items-center gap-2 px-4 py-2 text-sm font-semibold transition-colors duration-300 ${active ? 'bg-button text-on-button' : ''}`}
              >
                <span className={`underline underline-offset-8 transition-colors duration-300 ${active ? 'decoration-transparent' : 'decoration-transparent group-hover:decoration-accent'}`}>
                  {name}
                </span>
                <span className={`font-normal tabular-nums ${active ? '' : 'text-muted'}`}>
                  <span className="sr-only">, </span>
                  {count}
                  <span className="sr-only"> {count === 1 ? 'entry' : 'entries'}</span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/** Shows loading, error and empty states, and the content once there is some. */
export function CollectionBody({ collection, empty, skeleton, children }: { collection: Collection; empty: string; skeleton: ReactNode; children: ReactNode }) {
  const { pathname } = useLocation()
  const { loading, error, reload, items, all, hidden } = collection
  const words = useWords()
  if (loading) return <Loading>{skeleton}</Loading>
  if (error) return <LoadError error={error} retry={reload} />
  if (items.length === 0)
    return (
      <Notice title={all.length ? words('item.none_in_category') : empty}>
        {all.length > 0 && (
          <Link to={pathname} replace className="inline-flex min-h-11 items-center underline decoration-accent underline-offset-8">
            {words('item.show_all')}
          </Link>
        )}
      </Notice>
    )
  return (
    <>
      {children}
      {hidden > 0 && <p className="frame mt-16 text-sm text-muted">The first {all.length} entries are shown. {hidden} more are not listed here.</p>}
    </>
  )
}

export function Loading({ children }: { children: ReactNode }) {
  return (
    <div role="status" aria-label="Loading">
      <div aria-hidden className="animate-pulse">
        {children}
      </div>
    </div>
  )
}

export const Blank = ({ className = '' }: { className?: string }) => <div className={`bg-line/70 ${className}`} />

export function Notice({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="frame py-24 md:py-32">
      <p className="max-w-3xl font-display text-4xl leading-tight md:text-5xl">{title}</p>
      {children && <div className="mt-6 max-w-lg text-muted">{children}</div>}
    </div>
  )
}

export function LoadError({ error, retry }: { error: ApiError; retry: () => void }) {
  return (
    <div role="alert">
      <Notice title="This part of the site did not load.">
        <p>{error.message}</p>
        <Button variant="outline" className="mt-6" onClick={retry}>
          Try again
        </Button>
      </Notice>
    </div>
  )
}

/** Marks entries that stand in for real ones. */
export function SampleTag() {
  const words = useWords()
  return <span className="inline-block border border-gold px-2 py-0.5 text-xs leading-5 font-semibold text-ink">{words('item.sample')}</span>
}

/** Top of each listing page. */
export function SectionHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="frame grid gap-x-12 gap-y-6 pt-14 pb-10 md:pt-24 md:pb-14 lg:grid-cols-12 lg:items-end">
      <h1 className="text-[clamp(3.5rem,11vw,10rem)] leading-[0.86] wrap-anywhere lg:col-span-8">{title}</h1>
      {children && <p className="max-w-md text-lg text-muted lg:col-span-4 lg:pb-3">{children}</p>}
    </header>
  )
}
