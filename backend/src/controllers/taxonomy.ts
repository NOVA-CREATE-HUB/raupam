import type { RequestHandler } from 'express'
import { z } from 'zod'
import type { Context } from '../context.js'
import { HttpError } from '../middleware/error.js'
import { recordActivity } from '../services/activity.js'
import { slugify } from '../services/slug.js'
import { DuplicateError, listAll, ReferenceInUseError, type Category, type Store, type Tag } from '../store/types.js'

const text = (max: number) => z.string().trim().max(max)
const slug = text(80).regex(/^([a-z0-9]+(-[a-z0-9]+)*)?$/, 'Use lowercase letters, numbers and single hyphens').optional()

type Table = 'categories' | 'tags'
type Link = { content_id: string; term_id: string }

const NAMES = { categories: 'category', tags: 'tag' } as const
const SCHEMAS = {
  categories: z.object({ name: text(60).min(1, 'Name the category'), slug, description: text(400).optional() }),
  tags: z.object({ name: text(40).min(1, 'Name the tag'), slug }),
}

/** The two link tables differ only in a column name. This hides the difference. */
function linkTable(store: Store, table: Table) {
  const byContent = { column: 'content_id', ascending: true } as const
  if (table === 'categories') {
    return {
      async list(category_id?: string): Promise<Link[]> {
        const rows = await listAll(store, 'content_categories', {
          ...(category_id && { where: { category_id } }),
          order: [byContent, { column: 'category_id', ascending: true }],
        })
        return rows.map((row) => ({ content_id: row.content_id, term_id: row.category_id }))
      },
      count: (category_id: string) => store.count('content_categories', { where: { category_id } }),
      add: (content_id: string, category_id: string) => store.insert('content_categories', { content_id, category_id }),
      drop: (content_id: string, category_id: string) => store.remove('content_categories', { content_id, category_id }),
    }
  }
  return {
    async list(tag_id?: string): Promise<Link[]> {
      const rows = await listAll(store, 'content_tags', {
        ...(tag_id && { where: { tag_id } }),
        order: [byContent, { column: 'tag_id', ascending: true }],
      })
      return rows.map((row) => ({ content_id: row.content_id, term_id: row.tag_id }))
    },
    count: (tag_id: string) => store.count('content_tags', { where: { tag_id } }),
    add: (content_id: string, tag_id: string) => store.insert('content_tags', { content_id, tag_id }),
    drop: (content_id: string, tag_id: string) => store.remove('content_tags', { content_id, tag_id }),
  }
}

/** Categories and tags follow the same rules, so one controller serves both. */
export function taxonomyController({ store }: Context, table: Table) {
  const name = NAMES[table]
  const links = linkTable(store, table)

  /** Visitors only get counts of what they can see. */
  async function usage(publishedOnly: boolean): Promise<Map<string, number>> {
    const [all, published] = await Promise.all([
      links.list(),
      publishedOnly
        ? listAll(store, 'content_items', { where: { status: 'published' }, order: [{ column: 'id', ascending: true }] })
        : null,
    ])
    const visible = published && new Set(published.map((item) => item.id))
    const counts = new Map<string, number>()
    for (const { content_id, term_id } of all) {
      if (!visible || visible.has(content_id)) counts.set(term_id, (counts.get(term_id) ?? 0) + 1)
    }
    return counts
  }

  const view = (row: Category | Tag, count: number) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    ...('description' in row && { description: row.description }),
    usage: count,
  })

  function parse(body: unknown) {
    const input = SCHEMAS[table].parse(body)
    const address = input.slug || slugify(input.name)
    if (!address) throw new HttpError(400, 'Some details need another look.', { slug: 'Add an address using the letters a to z' })
    return { ...input, slug: address }
  }

  const taken = (error: unknown) =>
    error instanceof DuplicateError
      ? new HttpError(409, `A ${name} with that name or address already exists.`, { name: 'Choose a different name' })
      : error

  const gone = () => new HttpError(404, `That ${name} no longer exists.`)

  const list: RequestHandler = async (req, res) => {
    const [rows, counts] = await Promise.all([
      listAll(store, table, { order: [{ column: 'name', ascending: true }] }),
      usage(!req.staff),
    ])
    const items = rows.map((row) => view(row, counts.get(row.id) ?? 0)).sort((a, b) => a.name.localeCompare(b.name))
    res.json({ items, count: items.length })
  }

  const create: RequestHandler = async (req, res) => {
    const by = req.staff!.user_id
    const row = await store.insert(table, { ...parse(req.body), created_by: by, updated_by: by }).catch((error) => {
      throw taken(error)
    })
    await recordActivity(store, req.staff!, { action: 'created', entity_type: name, entity_id: row.id, summary: row.name })
    res.status(201).json(view(row, 0))
  }

  const update: RequestHandler = async (req, res) => {
    const id = z.uuid().parse(req.params.id)
    const row = await store.update(table, { id }, { ...parse(req.body), updated_by: req.staff!.user_id }).catch((error) => {
      throw taken(error)
    })
    if (!row) throw gone()
    await recordActivity(store, req.staff!, { action: 'updated', entity_type: name, entity_id: id, summary: row.name })
    res.json(view(row, await links.count(id)))
  }

  /** Moves every item to another category or tag. Safe to repeat if it stops halfway. */
  async function reassign(from: string, to: string) {
    const already = new Set((await links.list(to)).map((link) => link.content_id))
    for (const { content_id } of await links.list(from)) {
      if (!already.has(content_id)) {
        await links.add(content_id, to).catch((error: unknown) => {
          if (!(error instanceof DuplicateError)) throw error
        })
      }
      await links.drop(content_id, from)
    }
  }

  const remove: RequestHandler = async (req, res) => {
    const id = z.uuid().parse(req.params.id)
    const { reassign_to } = z.object({ reassign_to: z.uuid().optional() }).parse(req.query)
    if (!(await store.count(table, { where: { id } }))) throw gone()
    if (reassign_to) {
      if (reassign_to === id) throw new HttpError(400, `Choose a different ${name} to move the items to.`)
      if (!(await store.count(table, { where: { id: reassign_to } }))) {
        throw new HttpError(400, `The ${name} you chose to move the items to no longer exists.`)
      }
      await reassign(id, reassign_to)
    }
    const removed = await store.remove(table, { id }).catch(async (error: unknown) => {
      if (!(error instanceof ReferenceInUseError)) throw error
      const count = await links.count(id)
      throw new HttpError(409, `This ${name} is used by ${count} ${count === 1 ? 'item' : 'items'}. Choose another ${name} to move them to.`)
    })
    if (!removed) throw gone()
    await recordActivity(store, req.staff!, { action: 'deleted', entity_type: name, entity_id: id, summary: removed.name })
    res.status(204).end()
  }

  return { list, create, update, remove }
}
