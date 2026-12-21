import { Link, useParams } from 'react-router-dom'
import { pathOf, TYPE_NAMES } from '../lib/content'
import type { ContentItem, ContentType, Page } from '../lib/types'
import { useApi } from '../lib/useApi'
import { usePageMeta } from '../lib/usePageMeta'
import { useImageSizes } from './GalleryImages'
import { ItemView } from './ItemView'
import NotFoundPage from './NotFoundPage'
import { Blank, LoadError, Loading } from './SectionParts'

export default function ItemPage({ type }: { type: ContentType }) {
  const { slug = '' } = useParams()
  const { data: item, error, reload } = useApi<ContentItem>(`/content/${encodeURIComponent(slug)}`)
  // Waiting for the picture's size means the page appears once, already in its final shape.
  const { ready } = useImageSizes([item?.image_url ?? ''])

  if (error?.status === 404 || (item && item.type !== type)) return <NotFoundPage />
  if (error) return <LoadError error={error} retry={reload} />
  if (!item || !ready) return <ItemSkeleton />
  return <LoadedItem key={item.id} item={item} />
}

function LoadedItem({ item }: { item: ContentItem }) {
  usePageMeta(item.seo_title || item.title, item.seo_description || item.summary)
  return (
    <>
      <ItemView item={item} />
      {item.type !== 'page' && <NextItem item={item} />}
    </>
  )
}

function NextItem({ item }: { item: ContentItem }) {
  const { data } = useApi<Page<ContentItem>>(`/content?type=${item.type}&limit=200`)
  const items = data?.items ?? []
  const next = items[(items.findIndex(({ id }) => id === item.id) + 1) % items.length]
  if (!next || next.id === item.id) return null
  return (
    <nav aria-label={`More ${TYPE_NAMES[item.type].many.toLowerCase()}`} className="border-t">
      <Link to={pathOf(next)} className="group frame grid items-center gap-x-12 gap-y-8 py-14 md:grid-cols-12 md:py-20">
        <span className="md:col-span-8">
          <span className="block text-sm text-muted">Next {TYPE_NAMES[item.type].one.toLowerCase()}</span>
          <span className="mt-3 block font-display text-5xl leading-[0.95] underline decoration-transparent decoration-1 underline-offset-[0.14em] transition-colors duration-500 group-hover:decoration-accent md:text-7xl">
            {next.title}
          </span>
        </span>
        {next.image_url && (
          <span className="block aspect-3/2 overflow-hidden max-md:max-w-56 md:col-span-3 md:col-start-10">
            <img src={next.image_url} alt="" loading="lazy" className="size-full object-cover" />
          </span>
        )}
      </Link>
    </nav>
  )
}

function ItemSkeleton() {
  return (
    <Loading>
      <div className="frame min-h-dvh pt-24 md:pt-32">
        <Blank className="h-20 max-w-2xl md:h-28" />
        <div className="mt-14 grid gap-12 lg:grid-cols-12">
          <Blank className="aspect-2/1 lg:col-span-8" />
          <div className="flex flex-col justify-end gap-3 lg:col-span-4">
            <Blank className="h-6" />
            <Blank className="h-6 w-4/5" />
            <Blank className="h-6 w-1/2" />
          </div>
        </div>
      </div>
    </Loading>
  )
}
