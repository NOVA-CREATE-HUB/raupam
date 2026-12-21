import { useState } from 'react'
import { Link } from 'react-router-dom'
import { pathOf } from '../lib/content'
import type { ContentItem, Page } from '../lib/types'
import { useWords } from '../lib/settings'
import { useApi } from '../lib/useApi'
import { HomeStatus } from './HomeStatus'
import { SiteTextLink } from './SiteTextLink'

/** Pictures hung like kente: narrow strips joined edge to edge. The one you point at opens. */
export function HomeGallery() {
  const { data, error, loading, reload } = useApi<Page<ContentItem>>('/content?type=gallery&limit=7')
  const [open, setOpen] = useState(0)
  const words = useWords()
  if (loading || error) return <HomeStatus name="gallery" error={error} retry={reload} />
  const items = data?.items.filter((item) => item.image_url) ?? []
  if (!items.length) return null

  return (
    <section data-part="gallery" aria-labelledby="gallery-title" className="pb-20 lg:pb-36">
      <div className="frame mb-8 flex max-w-none flex-col sm:flex-row sm:items-end justify-between sm:gap-6 lg:mb-12">
        <h2 id="gallery-title" className="text-[clamp(2.75rem,6vw,6.5rem)]">
          {words('home.gallery_heading')}
        </h2>
        <SiteTextLink to="/gallery">
          {words('home.gallery_link')}
        </SiteTextLink>
      </div>
      <ul className="flex snap-x snap-mandatory overflow-x-auto lg:overflow-x-clip">
        {items.map((item, index) => (
          <li
            key={item.id}
            onPointerEnter={() => setOpen(index)}
            className={`w-[68vw] shrink-0 snap-start transition-[flex-grow] duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] sm:w-[42vw] lg:w-0 lg:min-w-0 lg:shrink lg:basis-0 ${index === open ? 'lg:grow-[5]' : 'lg:grow'}`}
          >
            <Link to={pathOf(item)} onFocus={() => setOpen(index)} className="group block -outline-offset-4">
              <span className="relative block h-[clamp(24rem,62svh,54rem)] overflow-hidden">
                <img src={item.image_url} alt={item.image_alt || item.title} loading="lazy" className="absolute top-0 left-1/2 h-full w-auto max-w-none min-w-full -translate-x-1/2 object-cover" />
              </span>
              <span dir="auto" className={`block overflow-visible px-5 pt-4 font-display text-2xl font-medium whitespace-nowrap underline decoration-transparent decoration-1 underline-offset-8 transition-[opacity,text-decoration-color] duration-500 group-hover:decoration-accent lg:text-3xl ${index === open ? 'lg:opacity-100 lg:delay-300' : 'lg:opacity-0'}`}>
                {item.title}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
