import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Reveal } from '../components/Reveal'
import { pathOf } from '../lib/content'
import type { ContentItem, Page } from '../lib/types'
import { useWords } from '../lib/settings'
import { useApi } from '../lib/useApi'
import { HomeStatus } from './HomeStatus'
import { SampleTag } from './SectionParts'
import { SiteTextLink } from './SiteTextLink'

const SHOWN = 6

export function HomeInitiatives() {
  const { data, error, loading, reload } = useApi<Page<ContentItem>>('/content?type=initiative&limit=50')
  const [category, setCategory] = useState('')
  const words = useWords()

  if (loading || error) return <HomeStatus name="initiatives" error={error} retry={reload} />
  if (!data?.items.length) return null

  const categories = [...new Map(data.items.flatMap((item) => item.categories).map((term) => [term.slug, term])).values()]
  const matching = category ? data.items.filter((item) => item.categories.some((term) => term.slug === category)) : data.items
  const [first, ...rest] = matching.slice(0, SHOWN)
  if (!first) return null

  return (
    <section data-part="initiatives" aria-labelledby="initiatives-title" className="py-20 lg:py-36">
      <div className="frame max-w-none min-[112.5rem]:grid min-[112.5rem]:grid-cols-[3fr_9fr] min-[112.5rem]:gap-x-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between min-[112.5rem]:sticky min-[112.5rem]:top-28 min-[112.5rem]:flex-col min-[112.5rem]:items-start min-[112.5rem]:justify-start min-[112.5rem]:self-start">
          <h2 id="initiatives-title" className="text-[clamp(2.75rem,6vw,6.5rem)]">
            {words('home.initiatives_heading')}
          </h2>
          {categories.length > 1 && (
            <div role="group" aria-label="Filter initiatives by category" className="flex flex-wrap gap-y-1 min-[112.5rem]:flex-col min-[112.5rem]:items-start">
              {[{ slug: '', name: words('item.all') }, ...categories].map(({ slug, name }) => (
                <button
                  key={slug}
                  onClick={() => setCategory(slug)}
                  aria-pressed={category === slug}
                  className="min-h-11 px-4 py-2 text-sm font-semibold underline decoration-transparent underline-offset-8 transition-colors duration-300 hover:decoration-accent aria-pressed:bg-button aria-pressed:text-on-button aria-pressed:decoration-transparent"
                >
                  {name}
                </button>
              ))}
            </div>
          )}
        </div>
        <p role="status" className="sr-only">
          {matching.length} {matching.length === 1 ? 'initiative' : 'initiatives'} shown
        </p>

        <div className="mt-10 lg:mt-14 min-[112.5rem]:mt-0">
          <Reveal key={first.id}>
            <Link to={pathOf(first)} className="group grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
              {first.image_url && (
                <div className="overflow-hidden lg:col-span-7">
                  <img src={first.image_url} alt={first.image_alt} loading="lazy" className="aspect-[3/2] w-full object-cover transition-transform duration-[1400ms] ease-out group-hover:scale-[1.03]" />
                </div>
              )}
              <div className="flex flex-col items-start justify-end lg:col-span-5">
                {first.is_sample && <SampleTag />}
                <h3 dir="auto" className={`mt-5 leading-[0.9] ${first.title.length > 16 ? 'text-[clamp(2.5rem,5vw,6rem)]' : 'text-[clamp(3rem,6.4vw,7rem)]'}`}>{first.title}</h3>
                <p dir="auto" className="mt-6 max-w-md text-lg">{first.summary}</p>
                <span className="mt-6 inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline decoration-line underline-offset-8 transition-colors group-hover:decoration-accent">
                  {words('home.initiatives_more')} <ArrowRight size={16} strokeWidth={1.75} className="shrink-0" />
                </span>
              </div>
            </Link>
          </Reveal>

          {rest.length > 0 && (
            <ul className="mt-16 border-b lg:mt-24">
              {rest.map((item) => (
                <li key={item.id} className="border-t">
                  <Row item={item} />
                </li>
              ))}
            </ul>
          )}
          <SiteTextLink to="/initiatives" className="mt-8">
            {words('home.initiatives_link')}
          </SiteTextLink>
        </div>
      </div>
    </section>
  )
}

/** The slice of artwork opens out from a thread to a strip when the row is pointed at or focused. */
function Row({ item }: { item: ContentItem }) {
  return (
    <Link to={pathOf(item)} className="group flex items-stretch gap-5 lg:gap-8">
      <span className="relative w-3 shrink-0 overflow-hidden bg-line transition-[width] duration-700 ease-out lg:group-hover:w-40 lg:group-focus-visible:w-40">
        {item.image_url && <img src={item.image_url} alt="" loading="lazy" className="absolute inset-y-0 left-1/2 h-full w-40 max-w-none -translate-x-1/2 object-cover" />}
      </span>
      <span className="grid min-w-0 flex-1 grid-cols-1 items-baseline gap-x-8 gap-y-2 py-7 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_11rem] lg:py-9">
        <span dir="auto" className="font-display text-[clamp(1.9rem,3vw,3rem)] leading-none font-medium">{item.title}</span>
        <span dir="auto" className="max-w-xl text-muted">{item.summary}</span>
        <span className="flex items-center gap-4 text-sm">
          {item.is_sample && <SampleTag />}
          <span className="lg:ml-auto lg:text-right">{item.categories.map((term) => term.name).join(', ')}</span>
        </span>
      </span>
    </Link>
  )
}
