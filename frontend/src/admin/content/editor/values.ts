import { z } from 'zod'
import type { ContentItem, ContentType } from '../../../lib/types'
import { fullDetails, blankDetails } from '../kinds'
import { fromLocalInput, slugify, toLocalInput } from '../shared'

const text = (max: number) => z.string().max(max, `Keep this under ${max} characters`)

/** What the form checks before sending. The API has the final say on everything else. */
export const schema = z.object({
  title: text(200).refine((value) => value.trim(), 'Give this a title'),
  slug: text(100).regex(/^([a-z0-9]+(-[a-z0-9]+)*)?$/, 'Use lowercase letters, numbers and single hyphens'),
  summary: text(500),
  body: text(50_000),
  image_alt: text(300),
  location: text(160),
  event_date: z.string().refine((value) => !value || fromLocalInput(value), 'Check the date. Its year needs four digits'),
  sort_order: z.number('Use a whole number').int('Use a whole number').min(-10_000, 'Use a number above -10,000').max(10_000, 'Use a number below 10,000'),
  seo_title: text(70),
  seo_description: text(200),
  details: z.record(z.string(), z.unknown()),
}).superRefine((values, ctx) => {
  const details = values.details as Record<string, unknown>
  const problem = (field: string, message: string) => ctx.addIssue({ code: 'custom', path: ['details', field], message })
  if ('number' in details && 'structures' in details) {
    const number = details.number as number
    if (!Number.isInteger(number) || number < 1 || number > 12) problem('number', 'Use a whole number from 1 to 12')
  }
  for (const [field, value] of Object.entries(details)) {
    if (Array.isArray(value))
      value.forEach((line, i) => typeof line === 'string' && !line.trim() && ctx.addIssue({ code: 'custom', path: ['details', field, i], message: 'Fill in this line, or remove it' }))
  }
  if (typeof details.contact_email === 'string' && details.contact_email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.contact_email.trim()))
    problem('contact_email', 'Enter an address like name@example.com')
})

/** An item as the form holds it: whole terms rather than ids, and dates in local time. */
export type Values = Pick<
  ContentItem,
  | 'type' | 'title' | 'slug' | 'summary' | 'body' | 'sections' | 'categories' | 'tags' | 'image_url' | 'image_alt' | 'media_url'
  | 'location' | 'is_featured' | 'is_sample' | 'sort_order' | 'author_id' | 'seo_title' | 'seo_description' | 'pillar_id'
> & {
  event_date: string
  /** Every field of the kind's details, with blanks where nothing is stored. */
  details: Record<string, unknown>
}

export const blankValues = (type: ContentType, author_id: string): Values => ({
  type, author_id,
  title: '', slug: '', summary: '', body: '', sections: [], categories: [], tags: [], image_url: '', image_alt: '', media_url: '',
  location: '', event_date: '', is_featured: false, is_sample: false, sort_order: 0, seo_title: '', seo_description: '',
  details: blankDetails(type) as Record<string, unknown>, pillar_id: null,
})

export const toValues = (item: ContentItem): Values => ({
  type: item.type,
  title: item.title,
  slug: item.slug,
  summary: item.summary,
  body: item.body,
  sections: item.sections,
  categories: item.categories.map(({ id, name, slug }) => ({ id, name, slug })),
  tags: item.tags.map(({ id, name, slug }) => ({ id, name, slug })),
  image_url: item.image_url,
  image_alt: item.image_alt,
  media_url: item.media_url,
  location: item.location,
  event_date: toLocalInput(item.event_date),
  is_featured: item.is_featured,
  is_sample: item.is_sample,
  sort_order: item.sort_order,
  author_id: item.author_id,
  seo_title: item.seo_title,
  seo_description: item.seo_description,
  details: fullDetails(item.type, item.details),
  pillar_id: item.pillar_id ?? null,
})

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export const changedKeys = (values: Values, from: Values) => (Object.keys(values) as (keyof Values)[]).filter((key) => !same(values[key], from[key]))

/** The API's names for the chosen fields. */
export function toPayload(values: Values, keys: (keyof Values)[]): Record<string, unknown> {
  const payload: Record<string, unknown> = {}
  for (const key of keys) {
    if (key === 'categories') payload.category_ids = values.categories.map(({ id }) => id)
    else if (key === 'tags') payload.tag_ids = values.tags.map(({ id }) => id)
    else if (key === 'event_date') payload.event_date = fromLocalInput(values.event_date)
    else payload[key] = values[key]
  }
  return payload
}

/** The API's name for a field, turned back into the form's. */
export const formField = (field: string) => field.replace(/^category_ids/, 'categories').replace(/^tag_ids/, 'tags')

/** The item as it would look if it were saved now. */
export const toPreview = (values: Values, saved: ContentItem | undefined): ContentItem => {
  const now = new Date().toISOString()
  return {
    id: 'unsaved', status: 'draft', author_name: '', scheduled_for: null, published_at: null, created_at: now, updated_at: now,
    ...saved,
    ...values,
    details: values.details as ContentItem['details'],
    title: values.title || 'Untitled',
    slug: values.slug || slugify(values.title) || 'untitled',
    event_date: fromLocalInput(values.event_date),
  }
}
