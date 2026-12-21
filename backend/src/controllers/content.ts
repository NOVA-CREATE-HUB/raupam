import type { RequestHandler } from 'express'
import { z } from 'zod'
import type { Context } from '../context.js'
import { HttpError } from '../middleware/error.js'
import { assetUrl, link } from '../services/settings.js'
import { KIND_NAMES, LIBRARY_COLLECTIONS, PUBLICATION_TYPES } from '../shared/kinds.js'

const types = KIND_NAMES as [(typeof KIND_NAMES)[number], ...(typeof KIND_NAMES)[number][]]
const statuses = ['draft', 'pending', 'published', 'scheduled', 'archived'] as const

const text = (max: number) => z.string().trim().max(max)
const instant = z.iso.datetime({ offset: true, error: 'Enter a full date and time' }).nullable()
const heading = text(160)
const body = text(5000)
const image = { image_url: assetUrl, image_alt: text(300) }

/** A union would lose the message that says which addresses are allowed. */
const optionalLink = text(500).refine((href) => href === '' || link.safeParse(href).success, 'Use a page such as /join, or a full https:// address')

const section = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('hero'), heading, body, ...image }),
  z.object({ kind: z.literal('text_image'), heading, body, ...image, image_side: z.enum(['left', 'right']) }),
  z.object({
    kind: z.literal('features'),
    heading,
    items: z.array(z.object({ title: text(120), body: text(1000) })).max(12),
  }),
  z.object({
    kind: z.literal('testimonials'),
    heading,
    items: z.array(z.object({ quote: text(1000), name: text(120), role: text(120) })).max(12),
  }),
  z.object({ kind: z.literal('cta'), heading, body, label: text(40), href: optionalLink }),
  z.object({
    kind: z.literal('gallery'),
    heading,
    images: z.array(z.object({ url: assetUrl, alt: text(300) })).max(24),
  }),
])

const fields = z.object({
  type: z.enum(types),
  title: text(200).min(1, 'Give this a title'),
  slug: text(100).regex(/^([a-z0-9]+(-[a-z0-9]+)*)?$/, 'Use lowercase letters, numbers and single hyphens'),
  status: z.enum(statuses),
  summary: text(500),
  body: text(50_000),
  sections: z.array(section).max(30),
  /** Checked against the kind's own shape by the content service. */
  details: z.record(z.string(), z.unknown()),
  pillar_id: z.uuid().nullable(),
  image_url: assetUrl,
  image_alt: text(300),
  media_url: assetUrl,
  location: text(160),
  event_date: instant,
  is_featured: z.boolean(),
  is_sample: z.boolean(),
  sort_order: z.number().int().min(-10_000).max(10_000),
  seo_title: text(70),
  seo_description: text(200),
  author_id: z.uuid().nullable(),
  scheduled_for: instant,
  category_ids: z.array(z.uuid()).max(10),
  tag_ids: z.array(z.uuid()).max(20),
})

const createSchema = fields.partial().required({ type: true, title: true })
const updateSchema = fields.partial().extend({ expected_updated_at: z.iso.datetime({ offset: true }).optional() })

const slug = z.string().max(100)
const listSchema = z.object({
  type: z.enum(types).optional(),
  category: slug.optional(),
  tag: slug.optional(),
  /** A pillar's id or address. */
  pillar: slug.optional(),
  kind: z.enum(Object.keys(PUBLICATION_TYPES) as [string, ...string[]]).optional(),
  collection: z.enum(Object.keys(LIBRARY_COLLECTIONS) as [string, ...string[]]).optional(),
  q: z.string().trim().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
  offset: z.coerce.number().int().min(0).max(1_000_000).default(0),
})
const adminListSchema = listSchema.extend({
  status: z.enum(statuses).optional(),
  author: z.uuid().optional(),
  sort: z.enum(['updated_at', 'title', 'published_at', 'status']).default('updated_at'),
  direction: z.enum(['asc', 'desc']).default('desc'),
})
const bulkSchema = z.object({
  ids: z.array(z.uuid()).min(1, 'Choose at least one item').max(100, 'Choose at most 100 items'),
  action: z.enum(['publish', 'draft', 'archive', 'delete']),
})

/** Treats `?status=` like a missing filter, which is what an empty select sends. */
const given = (query: object) => Object.fromEntries(Object.entries(query).filter(([, value]) => value !== ''))

export function contentController({ content }: Context) {
  const list: RequestHandler = async (req, res) => {
    const { type, ...filters } = listSchema.parse(given(req.query))
    const page = await content.list({
      ...filters,
      visitor: true,
      where: { status: 'published', ...(type && { type }) },
      order: [
        { column: 'is_featured', ascending: false },
        { column: 'sort_order', ascending: true },
        { column: 'published_at', ascending: false },
        { column: 'id', ascending: true },
      ],
    })
    res.json(page)
  }

  const adminList: RequestHandler = async (req, res) => {
    const { type, status, author, sort, direction, ...filters } = adminListSchema.parse(given(req.query))
    const page = await content.list({
      ...filters,
      where: { ...(type && { type }), ...(status && { status }), ...(author && { author_id: author }) },
      order: [
        { column: sort, ascending: direction === 'asc' },
        { column: 'id', ascending: true },
      ],
    })
    res.json(page)
  }

  const bySlug: RequestHandler = async (req, res) => {
    const item = await content.find({ slug: String(req.params.slug), ...(!req.staff && { status: 'published' as const }) }, !req.staff)
    if (!item) throw new HttpError(404, 'We could not find that page.')
    res.json(item)
  }

  const byId: RequestHandler = async (req, res) => {
    const item = await content.find({ id: z.uuid().parse(req.params.id) })
    if (!item) throw new HttpError(404, 'That item no longer exists.')
    res.json(item)
  }

  const create: RequestHandler = async (req, res) => {
    res.status(201).json(await content.create(createSchema.parse(req.body), req.staff!))
  }

  const update: RequestHandler = async (req, res) => {
    const { expected_updated_at, ...input } = updateSchema.parse(req.body)
    res.json(await content.update(z.uuid().parse(req.params.id), input, req.staff!, expected_updated_at))
  }

  const bulk: RequestHandler = async (req, res) => {
    const { ids, action } = bulkSchema.parse(req.body)
    res.json({ changed: await content.bulk([...new Set(ids)], action, req.staff!) })
  }

  const remove: RequestHandler = async (req, res) => {
    await content.remove(z.uuid().parse(req.params.id), req.staff!)
    res.status(204).end()
  }

  return { list, adminList, bySlug, byId, create, update, bulk, remove }
}
