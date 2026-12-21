export type ContentType = 'initiative' | 'story' | 'gallery' | 'page'
export type Role = 'admin' | 'editor'
export type Channel = 'email' | 'sms'
export type DeliveryStatus = 'sent' | 'failed' | 'simulated'

export interface ContentItem {
  id: string
  slug: string
  type: ContentType
  title: string
  summary: string
  body: string
  category: string
  image_url: string
  image_alt: string
  media_url: string
  location: string
  event_date: string | null
  is_featured: boolean
  is_sample: boolean
  is_published: boolean
  published_at: string | null
  sort_order: number
  seo_title: string
  seo_description: string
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
  status: 'new' | 'reviewed' | 'contacted'
  email_sent: boolean
  sms_sent: boolean
  created_at: string
}

export interface CommunicationLog {
  id: string
  channel: Channel
  recipient: string
  subject_or_type: string
  status: DeliveryStatus
  provider_response: Record<string, unknown>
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
  created_at: string
}

export interface AdminProfile {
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
  updated_at: string
}

export interface Tables {
  content_items: ContentItem
  submissions: Submission
  communication_logs: CommunicationLog
  media: Media
  admin_profiles: AdminProfile
  site_settings: SiteSetting
}

export type TableName = keyof Tables

export interface Query<Row> {
  where?: { [K in keyof Row]?: Row[K] | Row[K][] }
  /** Only rows created at or after this ISO time. */
  since?: string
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

/** Raised by both stores when a unique column already holds the value. */
export class DuplicateError extends Error {}
