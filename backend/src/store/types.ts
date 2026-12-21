export type ContentType = 'initiative' | 'story' | 'gallery' | 'page'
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
  category: string
  message: string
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
  where?: { [K in keyof Row]?: Row[K] | Row[K][] }
  /** Only rows whose created_at is at or after this ISO time. */
  since?: string
  /** Case-insensitive text search across these columns. */
  search?: { columns: (keyof Row & string)[]; text: string }
  order?: { column: keyof Row & string; ascending: boolean }[]
  limit?: number
  offset?: number
}

/** The few operations the API needs, implemented by Supabase and by the local database. */
export interface Store {
  list<T extends TableName>(table: T, query?: Query<Tables[T]>): Promise<{ rows: Tables[T][]; count: number }>
  insert<T extends TableName>(table: T, row: Partial<Tables[T]>): Promise<Tables[T]>
  update<T extends TableName>(table: T, where: Partial<Tables[T]>, patch: Partial<Tables[T]>): Promise<Tables[T] | null>
  remove<T extends TableName>(table: T, where: Partial<Tables[T]>): Promise<Tables[T] | null>
  count<T extends TableName>(table: T, query?: Query<Tables[T]>): Promise<number>
}

/** Raised by both stores when a unique column already holds the value, or a row is still referenced. */
export class DuplicateError extends Error {}
