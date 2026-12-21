import type { Kind } from '../shared/kinds.js'

/** See shared/kinds.ts for what each kind is called and where it lives. */
export type ContentType = Kind
export type ContentStatus = 'draft' | 'pending' | 'published' | 'scheduled' | 'archived'
export type Role = 'super_admin' | 'admin' | 'editor'
export type SubmissionStatus = 'new' | 'reviewed' | 'contacted' | 'archived'

/** Ready-made blocks a page can be built from. Text fields named body are Markdown. */
export type Section =
  | { kind: 'hero'; heading: string; body: string; image_url: string; image_alt: string }
  | { kind: 'text_image'; heading: string; body: string; image_url: string; image_alt: string; image_side: 'left' | 'right' }
  | { kind: 'features'; heading: string; items: { title: string; body: string }[] }
  | { kind: 'testimonials'; heading: string; items: { quote: string; name: string; role: string }[] }
  | { kind: 'cta'; heading: string; body: string; label: string; href: string }
  | { kind: 'gallery'; heading: string; images: { url: string; alt: string }[] }

export type Channel = 'email' | 'sms'
export type DeliveryStatus = 'pending' | 'sent' | 'failed' | 'simulated'

export interface ContentItem {
  id: string
  slug: string
  type: ContentType
  title: string
  status: ContentStatus
  summary: string
  body: string
  sections: Section[]
  /** The fields only this kind has (shared/kinds.ts DetailsByKind). Always an object. */
  details: Record<string, unknown>
  /** The pillar a programme or publication belongs to. */
  pillar_id: string | null
  image_url: string
  image_alt: string
  media_url: string
  location: string
  event_date: string | null
  is_featured: boolean
  is_sample: boolean
  sort_order: number
  seo_title: string
  seo_description: string
  author_id: string | null
  scheduled_for: string | null
  published_at: string | null
  created_by: string | null
  updated_by: string | null
  created_at: string
  updated_at: string
}

export interface Submission {
  id: string
  full_name: string
  email: string
  phone: string
  /** For join messages, the pathway key. Older messages hold a free category. */
  category: string
  message: string
  /** What the pathway asked for (shared/kinds.ts PathwayDetails). Empty for older messages. */
  details: Record<string, unknown>
  status: SubmissionStatus
  sms_consent: boolean
  email_sent: boolean
  sms_sent: boolean
  updated_by: string | null
  created_at: string
}

export interface CommunicationLog {
  id: string
  channel: Channel
  recipient: string
  subject_or_type: string
  event: string
  status: DeliveryStatus
  idempotency_key: string | null
  provider_response: Record<string, unknown>
  created_by: string | null
  created_at: string
}

export interface Media {
  id: string
  path: string
  url: string
  kind: 'image' | 'video' | 'document'
  title: string
  alt: string
  credit: string
  folder: string
  mime: string
  size: number
  width: number | null
  height: number | null
  created_by: string | null
  updated_by: string | null
  created_at: string
}

export interface Profile {
  user_id: string
  email: string
  full_name: string
  role: Role
  created_at: string
}

export interface SiteSetting {
  id: string
  key: string
  value: Record<string, unknown>
  is_public: boolean
  updated_by: string | null
  updated_at: string
}

export interface Category {
  id: string
  name: string
  slug: string
  description: string
  created_by: string | null
  updated_by: string | null
  created_at: string
  updated_at: string
}

export type Tag = Omit<Category, 'description'>

export interface Subscriber {
  id: string
  email: string
  status: 'subscribed' | 'unsubscribed'
  unsubscribe_token: string
  consented_at: string
  unsubscribed_at: string | null
  created_at: string
}

export interface Activity {
  id: string
  actor_id: string | null
  actor_name: string
  action: string
  entity_type: string
  entity_id: string | null
  summary: string
  created_at: string
}

export interface Tables {
  categories: Category
  tags: Tag
  content_categories: { content_id: string; category_id: string }
  content_tags: { content_id: string; tag_id: string }
  subscribers: Subscriber
  activity_logs: Activity
  content_items: ContentItem
  submissions: Submission
  communication_logs: CommunicationLog
  media: Media
  profiles: Profile
  site_settings: SiteSetting
}

export type TableName = keyof Tables

export interface Query<Row> {
  /** Equal to a value, to one of several values, or null. An empty array matches nothing. */
  where?: { [K in keyof Row]?: Row[K] | Row[K][] }
  /** For content_items only: the item must carry this category and this tag. */
  linked?: { category_id?: string; tag_id?: string }
  /** Only rows whose `details` hold these values, compared as text (true becomes 'true'). */
  details?: Record<string, string>
  /** Only rows whose created_at is at or after this ISO time. */
  since?: string
  /** Case-insensitive text search across these columns. */
  search?: { columns: (keyof Row & string)[]; text: string }
  /** Empty values come last in both directions. */
  order?: { column: keyof Row & string; ascending: boolean }[]
  limit?: number
  offset?: number
}

/** The few operations the API needs, implemented by Supabase and by the local database. */
export interface Store {
  list<T extends TableName>(table: T, query?: Query<Tables[T]>): Promise<{ rows: Tables[T][]; count: number }>
  insert<T extends TableName>(table: T, row: Partial<Tables[T]>): Promise<Tables[T]>
  /** Changes every matching row and returns the first, or null when nothing matched. */
  update<T extends TableName>(table: T, where: Partial<Tables[T]>, patch: Partial<Tables[T]>): Promise<Tables[T] | null>
  /** Deletes every matching row and returns the first, or null when nothing matched. */
  remove<T extends TableName>(table: T, where: Partial<Tables[T]>): Promise<Tables[T] | null>
  count<T extends TableName>(table: T, query?: Query<Tables[T]>): Promise<number>
}

/** Raised by both stores when a unique column already holds the value. */
export class DuplicateError extends Error {}

/** Raised by both stores when a row is still referenced, or points at a row that does not exist. */
export class ReferenceInUseError extends Error {}

/** Raised by both stores when the database refuses a value, such as a date that cannot exist. */
export class InvalidValueError extends Error {}

/** Turns a Postgres error code into one of the errors above. Returns null for anything unexpected. */
export function knownError({ code = '', message }: { code?: string; message: string }): Error | null {
  if (code === '23505') return new DuplicateError(message)
  if (code === '23503' || code === '23001') return new ReferenceInUseError(message)
  if (code === '23514' || code.startsWith('22')) return new InvalidValueError(message)
  return null
}

const BATCH = 1000

/** Every matching row. Supabase returns at most 1000 rows at a time, so `order` must be unambiguous. */
export async function listAll<T extends TableName>(
  store: Store,
  table: T,
  query: Query<Tables[T]> & Required<Pick<Query<Tables[T]>, 'order'>>,
): Promise<Tables[T][]> {
  const all: Tables[T][] = []
  for (;;) {
    const { rows } = await store.list(table, { ...query, limit: BATCH, offset: all.length })
    all.push(...rows)
    if (rows.length < BATCH) return all
  }
}
