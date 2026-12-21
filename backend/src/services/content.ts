import { HttpError } from '../middleware/error.js'
import {
  DuplicateError,
  listAll,
  type ContentItem,
  type ContentStatus,
  type Profile,
  type Query,
  type Section,
  type Store,
} from '../store/types.js'
import { recordActivity } from './activity.js'
import { EMAIL_KEY_LIFE_MS, type Comms } from './comms.js'
import { slugify } from './slug.js'

export interface Term {
  id: string
  name: string
  slug: string
}

/** An item as the API returns it. Who created or changed a row stays on the server. */
export type ContentView = Omit<ContentItem, 'created_by' | 'updated_by'> & {
  categories: Term[]
  tags: Term[]
  author_name: string
}

type ServerFields = 'id' | 'published_at' | 'created_by' | 'updated_by' | 'created_at' | 'updated_at'
type Fields = Partial<Omit<ContentItem, ServerFields>>

export type ContentInput = Fields & { category_ids?: string[]; tag_ids?: string[] }

export type ContentQuery = Omit<Query<ContentItem>, 'linked' | 'search'> & { category?: string; tag?: string; q?: string }

/** Addresses the public site already uses, so a CMS page cannot take them. */
const RESERVED = new Set([
  'story', 'initiatives', 'updates', 'gallery', 'join', 'unsubscribe', 'admin', 'preview',
  'api', 'uploads', 'images', 'assets', 'fonts', 'robots', 'sitemap',
])

const EDITOR_STATUSES: ContentStatus[] = ['draft', 'pending']
const ID_CHUNK = 100 // Keeps a Supabase request address under 8 KB.

const gone = () => new HttpError(404, 'That item no longer exists.')
const stale = () =>
  new HttpError(409, 'Someone else saved this while you were working. Reload it to see their changes, then add yours.')

const sameTime = (a: string | null, b: string | null) => (a && b ? Date.parse(a) === Date.parse(b) : a === b)

const without = (ids: Set<string>, excluded: Set<string>) => [...ids].filter((id) => !excluded.has(id))

const DESCRIBE = 'Describe the image for people who cannot see it'

/** What the editor calls each kind of section. */
const SECTION_NAMES: Record<Section['kind'], string> = {
  hero: 'Opening',
  text_image: 'Text and image',
  features: 'Points',
  testimonials: 'Quotes',
  cta: 'Invitation',
  gallery: 'Pictures',
}

/**
 * What a section still needs, keyed by its field. Null when it cannot be read: the API only stores
 * whole sections, but a row changed by hand in the database may hold anything.
 */
function sectionProblems(section: Section): Record<string, string> | null {
  const name = SECTION_NAMES[section?.kind]
  if (!name) return null
  const fields: Record<string, string> = {}
  const flag = (field: string, problem: string) => {
    fields[field] = `${name}: ${problem}`
  }
  const empty = () => flag('heading', 'there is nothing in this section yet. Fill it in, or remove it.')

  try {
    switch (section.kind) {
      case 'hero':
      case 'text_image':
        if (section.image_url && !section.image_alt) flag('image_alt', DESCRIBE.toLowerCase())
        if (!section.heading && !section.body && !section.image_url) empty()
        break
      case 'cta':
        if (Boolean(section.label) !== Boolean(section.href)) flag(section.label ? 'href' : 'label', 'a button needs both a label and an address')
        else if (!section.heading && !section.body && !section.label) empty()
        break
      case 'features':
        if (section.items.length === 0) empty()
        section.items.forEach(({ title, body }, n) => {
          if (!title && !body) flag(`items.${n}.title`, 'write this point, or remove it')
        })
        break
      case 'testimonials':
        if (section.items.length === 0) empty()
        section.items.forEach(({ quote }, n) => {
          if (!quote) flag(`items.${n}.quote`, 'write this quote, or remove it')
        })
        break
      case 'gallery':
        if (section.images.length === 0) empty()
        section.images.forEach(({ url, alt }, n) => {
          if (!url) flag(`images.${n}.url`, 'choose an image, or remove this one')
          else if (!alt) flag(`images.${n}.alt`, DESCRIBE.toLowerCase())
        })
    }
    return fields
  } catch {
    return null
  }
}

/** What must be fixed before the public can see an item. */
function publishingProblems({ image_url, image_alt, sections }: Pick<ContentItem, 'image_url' | 'image_alt' | 'sections'>) {
  const fields: Record<string, string> = {}
  if (image_url && !image_alt) fields.image_alt = DESCRIBE
  sections.forEach((section, i) => {
    const problems = sectionProblems(section) ?? { heading: 'This section cannot be read. Remove it and add it again.' }
    for (const [field, problem] of Object.entries(problems)) fields[`sections.${i}.${field}`] = problem
  })
  return fields
}

const LEFT_FOR_DRAFT = {
  published: 'unpublished',
  scheduled: 'unscheduled',
  archived: 'restored',
  pending: 'returned',
  draft: 'updated',
} as const

/** Names what a person did, for the activity list. */
function describeChange(before: ContentItem | null, after: ContentItem): string {
  if (before?.status === after.status) {
    const moved = after.status === 'scheduled' && !sameTime(before.scheduled_for, after.scheduled_for)
    return moved ? 'scheduled' : 'updated'
  }
  if (after.status === 'pending') return 'submitted'
  if (after.status !== 'draft') return after.status
  return before ? LEFT_FOR_DRAFT[before.status] : 'created'
}

export function createContentService(store: Store, comms: Comms) {
  const chunks = (ids: string[]) =>
    Array.from({ length: Math.ceil(ids.length / ID_CHUNK) }, (_, i) => ids.slice(i * ID_CHUNK, (i + 1) * ID_CHUNK))

  async function findRow(where: Query<ContentItem>['where']) {
    return (await store.list('content_items', { where, limit: 1 })).rows[0]
  }

  async function terms(table: 'categories' | 'tags', ids: string[]): Promise<Map<string, Term>> {
    const found = new Map<string, Term>()
    for (const chunk of chunks([...new Set(ids)])) {
      const { rows } = await store.list(table, { where: { id: chunk } })
      for (const { id, name, slug } of rows) found.set(id, { id, name, slug })
    }
    return found
  }

  async function categoryLinks(ids: string[]) {
    const lists = chunks(ids).map((content_id) =>
      listAll(store, 'content_categories', {
        where: { content_id },
        order: [{ column: 'content_id', ascending: true }, { column: 'category_id', ascending: true }],
      }),
    )
    return (await Promise.all(lists)).flat()
  }

  async function tagLinks(ids: string[]) {
    const lists = chunks(ids).map((content_id) =>
      listAll(store, 'content_tags', {
        where: { content_id },
        order: [{ column: 'content_id', ascending: true }, { column: 'tag_id', ascending: true }],
      }),
    )
    return (await Promise.all(lists)).flat()
  }

  async function authorNames(ids: string[]) {
    const lists = await Promise.all(chunks(ids).map((user_id) => store.list('profiles', { where: { user_id } })))
    return new Map(lists.flatMap(({ rows }) => rows).map((person) => [person.user_id, person.full_name]))
  }

  /** Adds categories, tags and the author's name in a few queries, however many rows there are. */
  async function present(rows: ContentItem[]): Promise<ContentView[]> {
    const ids = rows.map((row) => row.id)
    const [toCategories, toTags, names] = await Promise.all([
      categoryLinks(ids),
      tagLinks(ids),
      authorNames([...new Set(rows.flatMap((row) => row.author_id ?? []))]),
    ])
    const [categories, tags] = await Promise.all([
      terms('categories', toCategories.map((link) => link.category_id)),
      terms('tags', toTags.map((link) => link.tag_id)),
    ])
    const byName = (a: Term, b: Term) => a.name.localeCompare(b.name)
    return rows.map(({ created_by, updated_by, ...item }) => ({
      ...item,
      categories: toCategories
        .flatMap((link) => (link.content_id === item.id ? (categories.get(link.category_id) ?? []) : []))
        .sort(byName),
      tags: toTags.flatMap((link) => (link.content_id === item.id ? (tags.get(link.tag_id) ?? []) : [])).sort(byName),
      author_name: names.get(item.author_id ?? '') ?? '',
    }))
  }

  const presentOne = async (row: ContentItem): Promise<ContentView> => (await present([row]))[0]!

  async function termId(table: 'categories' | 'tags', slug: string) {
    return (await store.list(table, { where: { slug }, limit: 1 })).rows[0]?.id
  }

  async function list({ category, tag, q, ...query }: ContentQuery): Promise<{ items: ContentView[]; count: number }> {
    const [category_id, tag_id] = await Promise.all([
      category ? termId('categories', category) : undefined,
      tag ? termId('tags', tag) : undefined,
    ])
    if ((category && !category_id) || (tag && !tag_id)) return { items: [], count: 0 }
    const { rows, count } = await store.list('content_items', {
      ...query,
      linked: { ...(category_id && { category_id }), ...(tag_id && { tag_id }) },
      ...(q && { search: { columns: ['title', 'summary'], text: q } }),
    })
    return { items: await present(rows), count }
  }

  async function find(where: Query<ContentItem>['where']): Promise<ContentView | null> {
    const row = await findRow(where)
    return row ? presentOne(row) : null
  }

  async function freeSlug(title: string) {
    const base = slugify(title) || 'untitled'
    let slug = base
    for (let n = 2; RESERVED.has(slug) || (await findRow({ slug })); n++) slug = `${base}-${n}`
    return slug
  }

  async function checkLinks({ category_ids = [], tag_ids = [], author_id }: ContentInput) {
    const [categories, tags, author] = await Promise.all([
      terms('categories', category_ids),
      terms('tags', tag_ids),
      author_id ? store.count('profiles', { where: { user_id: author_id } }) : 1,
    ])
    const fields: Record<string, string> = {}
    if (category_ids.some((id) => !categories.has(id))) fields.category_ids = 'One of these categories no longer exists'
    if (tag_ids.some((id) => !tags.has(id))) fields.tag_ids = 'One of these tags no longer exists'
    if (!author) fields.author_id = 'That person no longer has access'
    if (Object.keys(fields).length) throw new HttpError(400, 'Some details need another look.', fields)
  }

  const blank = { status: 'draft', image_url: '', image_alt: '', sections: [], scheduled_for: null, published_at: null }

  /** Applies the workflow rules and returns the row values to store. */
  function plan(before: ContentItem | null, fields: Fields, actor: Profile): Partial<ContentItem> {
    const next = { ...(before ?? blank), ...fields } as ContentItem

    if (actor.role === 'editor') {
      if (before && !EDITOR_STATUSES.includes(before.status)) {
        throw new HttpError(403, 'Only an administrator can change this item now. Ask one to return it to draft.')
      }
      if (!EDITOR_STATUSES.includes(next.status)) {
        throw new HttpError(403, 'Editors can save drafts and submit them for approval. An administrator publishes them.')
      }
      if (fields.author_id && fields.author_id !== before?.author_id && fields.author_id !== actor.user_id) {
        throw new HttpError(403, 'Only an administrator can name someone else as the author.')
      }
    }

    if (next.type === 'page' && RESERVED.has(next.slug)) {
      throw new HttpError(400, 'The site already uses that address.', { slug: 'Choose a different address' })
    }
    if (next.type !== 'page' && next.sections.length) {
      throw new HttpError(400, 'Only pages can have sections.', { sections: 'Remove the sections, or make this a page' })
    }

    const isPublic = next.status === 'published' || next.status === 'scheduled'
    const problems = isPublic ? publishingProblems(next) : {}
    if (next.status === 'scheduled') {
      const unchanged = before?.status === 'scheduled' && sameTime(before.scheduled_for, next.scheduled_for)
      if (!next.scheduled_for) problems.scheduled_for = 'Choose a date and time'
      else if (!unchanged && Date.parse(next.scheduled_for) <= Date.now()) problems.scheduled_for = 'Choose a time in the future'
    }
    if (Object.keys(problems).length) {
      throw new HttpError(400, 'A few things need fixing before this can go public.', problems)
    }

    return {
      ...fields,
      scheduled_for: next.status === 'scheduled' ? next.scheduled_for : null,
      published_at: next.published_at ?? (next.status === 'published' ? new Date().toISOString() : null),
      updated_by: actor.user_id,
    }
  }

  /** Two people may add the same category or tag at once. Either way it is there. */
  const unlessLinked = (error: unknown) => {
    if (!(error instanceof DuplicateError)) throw error
  }

  /** Makes the stored links equal to `wanted`. */
  async function saveLinks(content_id: string, { category_ids, tag_ids }: ContentInput) {
    if (category_ids) {
      const current = new Set((await categoryLinks([content_id])).map((link) => link.category_id))
      const wanted = new Set(category_ids)
      for (const category_id of without(wanted, current)) await store.insert('content_categories', { content_id, category_id }).catch(unlessLinked)
      for (const category_id of without(current, wanted)) await store.remove('content_categories', { content_id, category_id })
    }
    if (tag_ids) {
      const current = new Set((await tagLinks([content_id])).map((link) => link.tag_id))
      const wanted = new Set(tag_ids)
      for (const tag_id of without(wanted, current)) await store.insert('content_tags', { content_id, tag_id }).catch(unlessLinked)
      for (const tag_id of without(current, wanted)) await store.remove('content_tags', { content_id, tag_id })
    }
  }

  /** Records the change, and tells people the first time an item goes public. Sending happens in the background. */
  async function finish(before: ContentItem | null, after: ContentItem, actor: Profile | null) {
    await recordActivity(store, actor, {
      action: describeChange(before, after),
      entity_type: 'content',
      entity_id: after.id,
      summary: after.title,
    })
    if (after.status === 'published' && !before?.published_at) {
      void comms.contentPublished(after).catch((error: unknown) => console.error('Publication notice failed:', error))
    }
  }

  const slugTaken = (error: unknown) =>
    error instanceof DuplicateError
      ? new HttpError(409, 'Another item already uses that address.', { slug: 'Choose a different address' })
      : error

  async function create({ category_ids, tag_ids, ...fields }: ContentInput & { title: string }, actor: Profile) {
    const slug = fields.slug || (await freeSlug(fields.title))
    const author_id = fields.author_id ?? actor.user_id
    const values = plan(null, { ...fields, slug, author_id }, actor)
    await checkLinks({ category_ids, tag_ids, author_id })
    const row = await store.insert('content_items', { ...values, created_by: actor.user_id }).catch((error) => {
      throw slugTaken(error)
    })
    try {
      await saveLinks(row.id, { category_ids, tag_ids })
    } catch (error) {
      await store.remove('content_items', { id: row.id })
      throw error
    }
    await finish(null, row, actor)
    return presentOne(row)
  }

  /**
   * Saves only if the row is still the one the rules were checked against. If it changed in
   * between, the rules run again on the new row, so two people cannot slip past them together.
   */
  async function change(id: string, input: ContentInput, actor: Profile, expected?: string) {
    const { category_ids, tag_ids, ...fields } = input
    if (!fields.slug) delete fields.slug
    await checkLinks(input)
    for (let attempt = 0; attempt < 5; attempt++) {
      const before = await findRow({ id })
      if (!before) throw gone()
      const values = plan(before, fields, actor)
      if (expected && !sameTime(expected, before.updated_at)) throw stale()
      const after = await store.update('content_items', { id, updated_at: before.updated_at }, values).catch((error) => {
        throw slugTaken(error)
      })
      if (!after) continue
      await saveLinks(id, { category_ids, tag_ids })
      await finish(before, after, actor)
      return after
    }
    throw stale()
  }

  async function update(id: string, input: ContentInput, actor: Profile, expected?: string) {
    return presentOne(await change(id, input, actor, expected))
  }

  async function remove(id: string, actor: Profile) {
    const removed = await store.remove('content_items', { id })
    if (!removed) throw gone()
    await recordActivity(store, actor, { action: 'deleted', entity_type: 'content', entity_id: id, summary: removed.title })
  }

  /**
   * Checks every item first, so a bulk publish either starts clean or changes nothing. An item with
   * a section that cannot be read is left out, and says why when it is published on its own.
   */
  async function bulk(ids: string[], action: 'publish' | 'draft' | 'archive' | 'delete', actor: Profile): Promise<number> {
    const status = ({ publish: 'published', draft: 'draft', archive: 'archived', delete: null } as const)[action]
    const { rows } = await store.list('content_items', { where: { id: ids } })
    const targets = rows.filter((row) => row.status !== status && (status !== 'published' || row.sections.every(sectionProblems)))
    if (status === 'published') {
      const blocked = targets.filter((row) => Object.keys(publishingProblems(row)).length)
      if (blocked.length) {
        const names = blocked.slice(0, 3).map((row) => `“${row.title}”`).join(', ')
        const more = blocked.length > 3 ? ` and ${blocked.length - 3} more` : ''
        throw new HttpError(400, `Nothing was published. Some pictures, buttons or sections are not finished in ${names}${more}. Open each one to see what is missing.`)
      }
    }
    let changed = 0
    const run = async (id: string) => {
      try {
        await (status ? change(id, { status }, actor) : remove(id, actor))
        changed += 1
      } catch (error) {
        // Someone deleted it a moment ago. The rest should still go through.
        if (!(error instanceof HttpError && error.status === 404)) throw error
      }
    }
    for (let i = 0; i < targets.length; i += 10) await Promise.all(targets.slice(i, i + 10).map(({ id }) => run(id)))
    return changed
  }

  /** Publishes everything whose time has come. The conditional update lets only one server win each item. */
  async function publishDue(): Promise<number> {
    const { rows } = await store.list('content_items', {
      where: { status: 'scheduled' },
      order: [{ column: 'scheduled_for', ascending: true }, { column: 'id', ascending: true }],
      limit: 100,
    })
    let published = 0
    for (const before of rows) {
      if (Date.parse(before.scheduled_for!) > Date.now()) break
      const after = await store.update(
        'content_items',
        { id: before.id, status: 'scheduled', updated_at: before.updated_at },
        { status: 'published', scheduled_for: null, published_at: before.published_at ?? new Date().toISOString() },
      )
      if (!after) continue
      published += 1
      await finish(before, after, null)
    }
    return published
  }

  /** Carries on with recent announcements that an outage or a restart cut short. */
  async function resumeAnnouncements(): Promise<void> {
    const { rows } = await store.list('content_items', {
      where: { status: 'published' },
      order: [{ column: 'published_at', ascending: false }, { column: 'id', ascending: true }],
      limit: 100,
    })
    for (const item of rows) {
      if (!item.published_at || Date.now() - Date.parse(item.published_at) > EMAIL_KEY_LIFE_MS) break
      await comms.resumeAnnouncement(item)
    }
  }

  return { list, find, create, update, remove, bulk, publishDue, resumeAnnouncements }
}

export type ContentService = ReturnType<typeof createContentService>
