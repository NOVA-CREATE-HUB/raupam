import type { RequestHandler } from 'express'
import { z } from 'zod'
import type { Context } from '../context.js'
import { HttpError } from '../middleware/error.js'
import { assetUrl } from '../services/settings.js'
import type { ContentItem, Query } from '../store/types.js'

const types = ['initiative', 'story', 'gallery', 'page'] as const

/** Addresses the public site already uses, so a CMS page cannot take them. */
const RESERVED = new Set([
  'story', 'initiatives', 'updates', 'gallery', 'join', 'admin', 'preview',
  'api', 'uploads', 'images', 'assets', 'fonts', 'robots', 'sitemap',
])

const slugify = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 80)
    .replace(/^-+|-+$/g, '')

const text = (max: number) => z.string().trim().max(max)

const fields = z.object({
  type: z.enum(types),
  title: text(200).min(1, 'Give this a title'),
  slug: text(100).regex(/^([a-z0-9]+(-[a-z0-9]+)*)?$/, 'Use lowercase letters, numbers and single hyphens'),
  summary: text(500),
  body: text(50_000),
  category: text(60),
  image_url: assetUrl,
  image_alt: text(300),
  media_url: assetUrl,
  location: text(160),
  event_date: z.iso.datetime({ offset: true }).nullable(),
  is_featured: z.boolean(),
  is_sample: z.boolean(),
  is_published: z.boolean(),
  sort_order: z.number().int().min(-10_000).max(10_000),
  seo_title: text(70),
  seo_description: text(200),
})

const createSchema = fields.partial().required({ type: true, title: true })
const updateSchema = fields.partial()
const listSchema = z.object({
  type: z.enum(types).optional(),
  category: z.string().max(60).optional(),
  drafts: z.enum(['1']).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
  offset: z.coerce.number().int().min(0).default(0),
})

const checkImageAlt = (item: Partial<ContentItem>) => {
  if (item.is_published && item.image_url && !item.image_alt) {
    throw new HttpError(400, 'Describe the image before publishing, for people who cannot see it.', {
      image_alt: 'Describe the image',
    })
  }
}

const checkSlug = (type: string, slug: string) => {
  if (type === 'page' && RESERVED.has(slug)) {
    throw new HttpError(400, 'The site already uses that address.', { slug: 'Choose a different address' })
  }
}

export function contentController({ store }: Context) {
  const find = async (where: Query<ContentItem>['where']) =>
    (await store.list('content_items', { where, limit: 1 })).rows[0]

  async function freeSlug(title: string) {
    const base = slugify(title) || 'untitled'
    let slug = base
    for (let n = 2; RESERVED.has(slug) || (await find({ slug })); n++) slug = `${base}-${n}`
    return slug
  }

  const list: RequestHandler = async (req, res) => {
    const { type, category, drafts, limit, offset } = listSchema.parse(req.query)
    const includeDrafts = Boolean(drafts && req.staff)
    const { rows, count } = await store.list('content_items', {
      where: {
        ...(type && { type }),
        ...(category && { category }),
        ...(!includeDrafts && { is_published: true }),
      },
      order: [
        { column: 'is_featured', ascending: false },
        { column: 'sort_order', ascending: true },
        { column: 'created_at', ascending: false },
      ],
      limit,
      offset,
    })
    res.json({ items: rows, count })
  }

  const bySlug: RequestHandler = async (req, res) => {
    const item = await find({ slug: String(req.params.slug) })
    if (!item || (!item.is_published && !req.staff)) throw new HttpError(404, 'We could not find that page.')
    res.json(item)
  }

  const byId: RequestHandler = async (req, res) => {
    const item = await find({ id: z.uuid().parse(req.params.id) })
    if (!item) throw new HttpError(404, 'That item no longer exists.')
    res.json(item)
  }

  const create: RequestHandler = async (req, res) => {
    const input = createSchema.parse(req.body)
    checkImageAlt(input)
    const slug = input.slug || (await freeSlug(input.title))
    checkSlug(input.type, slug)
    const published_at = input.is_published ? new Date().toISOString() : null
    res.status(201).json(await store.insert('content_items', { ...input, slug, published_at }))
  }

  const update: RequestHandler = async (req, res) => {
    const id = z.uuid().parse(req.params.id)
    const patch: Partial<ContentItem> = updateSchema.parse(req.body)
    const current = await find({ id })
    if (!current) throw new HttpError(404, 'That item no longer exists.')
    if (!patch.slug) delete patch.slug
    const next = { ...current, ...patch }
    checkImageAlt(next)
    checkSlug(next.type, next.slug)
    if (patch.is_published && !current.published_at) patch.published_at = new Date().toISOString()
    if (Object.keys(patch).length === 0) return void res.json(current)
    res.json(await store.update('content_items', { id }, patch))
  }

  const remove: RequestHandler = async (req, res) => {
    const removed = await store.remove('content_items', { id: z.uuid().parse(req.params.id) })
    if (!removed) throw new HttpError(404, 'That item no longer exists.')
    res.status(204).end()
  }

  return { list, bySlug, byId, create, update, remove }
}
