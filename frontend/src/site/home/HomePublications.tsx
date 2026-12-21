import { Link } from 'react-router-dom'
import { formatDate, pathOf } from '../../lib/content'
import { useWords } from '../../lib/settings'
import type { ContentItem } from '../../lib/types'
import type { PublicationDetails } from '../../../../backend/src/shared/kinds'
import { useTypeName } from '../publications/PublicationRow'
import { SampleTag } from '../SectionParts'
import { PartHead, PartStatus, usePublished } from './parts'

const title = 'underline decoration-transparent decoration-1 underline-offset-[0.12em] transition-colors duration-500 group-hover:decoration-accent'

function Dateline({ item }: { item: ContentItem }) {
  const typeName = useTypeName()((item.details as Partial<PublicationDetails>).kind)
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
      {typeName && <span className="font-semibold text-ink">{typeName}</span>}
      {item.published_at && <time dateTime={item.published_at}>{formatDate(item.published_at)}</time>}
      {item.is_sample && <SampleTag />}
    </p>
  )
}

const flagship = (item: ContentItem) => Boolean((item.details as Partial<PublicationDetails>).flagship)
const time = (item: ContentItem) => (item.published_at ? Date.parse(item.published_at) : 0)

/** The flagship first, then the most recently published. */
const newest = (items: ContentItem[]) => [...items].sort((a, b) => Number(flagship(b)) - Number(flagship(a)) || time(b) - time(a))

/** The newest three: the first set large, the other two beside it. The whole list is asked for, so that an older flagship is not left out. */
export function HomePublications() {
  const { items, loading, error, reload } = usePublished('story', 200)
  const words = useWords()
  if (loading || error) return <PartStatus error={error} retry={reload} />
  const [lead, ...others] = newest(items).slice(0, 3)
  if (!lead) return null

  return (
    <section data-part="publications" aria-labelledby="publications-title" className="py-20 lg:py-32">
      <div className="frame max-w-none">
        <PartHead id="publications-title" title={words('home.publications_heading')} link={{ to: '/publications', label: words('home.publications_link') }} />
        <div className="mt-12 grid gap-y-12 lg:mt-16 lg:grid-cols-12 lg:gap-x-10">
          <Link to={pathOf(lead)} className="group block border-t pt-6 lg:col-span-7">
            <Dateline item={lead} />
            <h3 dir="auto" className={`mt-5 text-[clamp(2.5rem,5.4vw,5.5rem)] leading-[0.95] tracking-[-0.02em] ${title}`}>
              {lead.title}
            </h3>
            {lead.summary && <p dir="auto" className="mt-6 max-w-lg text-lg leading-relaxed">{lead.summary}</p>}
          </Link>
          {others.length > 0 && (
            <ul className="flex flex-col gap-10 lg:col-span-4 lg:col-start-9">
              {others.map((item) => (
                <li key={item.id}>
                  <Link to={pathOf(item)} className="group block border-t pt-6">
                    <Dateline item={item} />
                    <h3 dir="auto" className={`mt-3 text-3xl leading-tight ${title}`}>
                      {item.title}
                    </h3>
                    {item.summary && <p dir="auto" className="mt-3 line-clamp-3 text-muted">{item.summary}</p>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
