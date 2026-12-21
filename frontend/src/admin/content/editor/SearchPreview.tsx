import type { Control } from 'react-hook-form'
import { useWatch } from 'react-hook-form'
import { pathOf } from '../../../lib/content'
import { useSettings } from '../../../lib/settings'
import { slugify } from '../shared'
import type { Values } from './values'

const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text)

/** How the page may appear in search results and when its link is shared. */
export function SearchPreview({ control }: { control: Control<Values> }) {
  const values = useWatch({ control }) as Values
  const { brand, seo } = useSettings().settings
  const title = values.seo_title || values.title || 'Untitled'
  const description = values.seo_description || values.summary || seo.description
  const path = pathOf({ type: values.type, slug: values.slug || slugify(values.title) })
  const image = values.image_url || seo.image_url

  return (
    <div className="flex flex-col gap-5 rounded-md bg-bg p-4">
      <div>
        <p className="mb-2 text-xs text-muted">In search results</p>
        <p className="truncate text-xs text-muted">{window.location.host + path}</p>
        <p className="mt-0.5 text-base leading-snug font-medium text-pretty">{cut(`${title} | ${brand.name}`, 62)}</p>
        <p className="mt-1 text-sm leading-snug text-muted">{cut(description, 158)}</p>
      </div>
      <div>
        <p className="mb-2 text-xs text-muted">When the link is shared</p>
        <div className="overflow-hidden rounded-md bg-surface shadow-soft">
          {image && <img src={image} alt="" className="aspect-[1.91] w-full object-cover" />}
          <div className="p-3">
            <p className="text-sm leading-snug font-semibold">{cut(title, 70)}</p>
            <p className="mt-1 line-clamp-2 text-xs text-muted">{description}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
