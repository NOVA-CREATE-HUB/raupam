import { Link } from 'react-router-dom'
import { Reveal } from '../components/Reveal'
import { formatDate, pathOf } from '../lib/content'
import type { ContentItem, Page } from '../lib/types'
import { useWords } from '../lib/settings'
import { useApi } from '../lib/useApi'
import { HomeStatus } from './HomeStatus'
import { SampleTag } from './SectionParts'
import { SiteTextLink } from './SiteTextLink'

const title = 'underline decoration-transparent decoration-1 underline-offset-[0.12em] transition-colors duration-500 group-hover:decoration-accent'

function Dateline({ item }: { item: ContentItem }) {
  return (
    <p className="flex items-center gap-4 text-sm text-muted">
      {item.published_at && <time dateTime={item.published_at}>{formatDate(item.published_at)}</time>}
      {item.is_sample && <SampleTag />}
    </p>
  )
}

export function HomeUpdates() {
  const { data, error, loading, reload } = useApi<Page<ContentItem>>('/content?type=story&limit=3')
  const words = useWords()
  if (loading || error) return <HomeStatus name="updates" error={error} retry={reload} />
  const [lead, ...others] = data?.items ?? []
  if (!lead) return null

  return (
    <section data-part="updates" aria-labelledby="updates-title" className="border-t py-20 lg:py-36">
      <div className="frame grid max-w-none grid-cols-1 gap-y-14 lg:grid-cols-12 lg:gap-x-10">
        <div className="flex items-end justify-between gap-6 lg:col-span-12">
          <h2 id="updates-title" className="text-2xl lg:text-3xl">
            {words('home.updates_heading')}
          </h2>
          <SiteTextLink to="/updates">
            {words('home.updates_link')}
          </SiteTextLink>
        </div>
        <Reveal className="lg:col-span-7">
          <Link to={pathOf(lead)} className="group block">
            <Dateline item={lead} />
            <h3 dir="auto" className={`mt-5 text-[clamp(3.25rem,8vw,13rem)] leading-[0.88] tracking-[-0.03em] ${title}`}>{lead.title}</h3>
            <p dir="auto" className="mt-8 max-w-lg text-xl leading-relaxed">{lead.summary}</p>
          </Link>
        </Reveal>
        <div className="flex flex-col gap-10 lg:col-span-4 lg:col-start-9 lg:border-l lg:pl-10">
          {others.map((item) => (
            <Reveal key={item.id}>
              <Link to={pathOf(item)} className="group block">
                <Dateline item={item} />
                <h3 dir="auto" className={`mt-3 text-4xl ${title}`}>{item.title}</h3>
                <p dir="auto" className="mt-3 text-muted">{item.summary}</p>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
