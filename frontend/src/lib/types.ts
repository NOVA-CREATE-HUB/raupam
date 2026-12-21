import type { DetailsByKind, Kind, Pathway, PathwayDetails } from '../../../backend/src/shared/kinds'
import type { MessageKey, WordKey } from '../../../backend/src/shared/words'

export type { WordKey }

/** See backend/src/shared/kinds.ts for what each kind is called and where it lives. */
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

export interface Term {
  id: string
  name: string
  slug: string
}
export interface Category extends Term {
  description: string
  usage: number
}
export interface Tag extends Term {
  usage: number
}

export interface ContentItem {
  id: string
  slug: string
  type: ContentType
  title: string
  summary: string
  status: ContentStatus
  /** Markdown */
  body: string
  sections: Section[]
  /** The fields only this kind has. See DetailsByKind; older items may have none. */
  details: Partial<DetailsByKind[ContentType]>
  /** The pillar a programme or publication belongs to. */
  pillar_id: string | null
  categories: Term[]
  tags: Term[]
  image_url: string
  image_alt: string
  media_url: string
  location: string
  event_date: string | null
  is_featured: boolean
  is_sample: boolean
  sort_order: number
  author_id: string | null
  author_name: string
  scheduled_for: string | null
  published_at: string | null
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
  /** For join messages, the pathway key (chapter, academy, fund, policy). Older messages hold a free category. */
  category: string
  message: string
  /** What the chosen pathway asked for. Empty for older messages. */
  details: Partial<PathwayDetails> | Record<string, never>
  status: SubmissionStatus
  sms_consent: boolean
  email_sent: boolean
  sms_sent: boolean
  created_at: string
}

export interface Subscriber {
  id: string
  email: string
  status: 'subscribed' | 'unsubscribed'
  consented_at: string
  unsubscribed_at: string | null
  created_at: string
  /** From their newest join message; null for somebody who only signed up in the footer. */
  about: { full_name: string; phone: string; country: string; pathway: string; message_id: string } | null
}

export interface CommunicationLog {
  id: string
  channel: 'email' | 'sms'
  recipient: string
  subject_or_type: string
  /** What caused it: 'manual', 'submission.confirmation', 'content.published', … */
  event: string
  status: 'pending' | 'sent' | 'failed' | 'simulated'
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

export interface Activity {
  id: string
  actor_name: string
  /** 'created', 'updated', 'submitted', 'published', 'scheduled', 'archived', 'deleted', … */
  action: string
  entity_type: string
  entity_id: string | null
  summary: string
  created_at: string
}

export interface Profile {
  user_id: string
  email: string
  full_name: string
  role: Role
  created_at: string
}

export interface Leader {
  /** "To be confirmed" until RAU-PAM names the person. */
  name: string
  role: string
  /** The council or unit, such as "Continental Council". */
  team: string
  bio: string
  image_url: string
}

/** The parts of the home page under the opening, each with a switch. */
export type HomePart = 'counts' | 'engines' | 'pillars' | 'rhythm' | 'publications' | 'symbol' | 'join'
export type Feature = 'motion' | 'compare' | 'exploded' | 'gravity' | 'split_flap' | 'liquid' | 'magnetic' | 'footer' | 'particles' | 'spotlight' | 'reveal' | 'join_form' | 'newsletter' | 'theme_switch' | 'cookie_banner'
export type ThemeColour = 'ground' | 'surface' | 'ink' | 'muted' | 'line' | 'accent' | `dark_${'ground' | 'surface' | 'ink' | 'muted' | 'line' | 'accent'}` | 'gold' | 'sun' | 'leaf'
export type Theme = Record<ThemeColour, string> & { display_font: 'cormorant' | 'playfair' | 'lora' | 'jakarta'; body_font: 'jakarta' | 'inter' | 'source' }

export interface Settings {
  /** `motto` is the second line in the footer. */
  brand: { name: string; full_name: string; strapline: string; tagline: string; motto: string; logo_url: string; favicon_url: string; default_theme: 'system' | 'light' | 'dark' }
  hero: {
    headline: string
    subtitle: string
    mission: string
    /** Blank means "use the supplied mural". */
    image_url: string
    image_alt: string
    primary_label: string
    primary_href: string
    secondary_label: string
    secondary_href: string
  }
  /** `order` runs from top to bottom under the opening and always names every part. */
  sections: Record<HomePart, boolean> & { order: HomePart[] }
  features: Record<Feature, boolean>
  theme: Theme
  /** Blank addresses mean "use the supplied artwork". */
  pictures: Record<'sketch_url' | `${'portrait' | 'lamp' | `join_${Pathway}`}_${'url' | 'alt'}` | `join_${Pathway}_credit`, string>
  /** Every sentence that is not content. Read it with useWords(). */
  words: Record<WordKey, string>
  /** The About page (address /about; it used to be the story). intro is Markdown. An empty list hides its part. */
  story: {
    heading: string
    intro: string
    /** "a school for the formation of continentally conscious leaders" and the other three. */
    roles: string[]
    shift: { from: string; to: string }[]
    structure: { name: string; role: string; horizon: string; organs: string[] }[]
    pipeline: { name: string; ages: string; body: string }[]
    /** Mentorship chain, performance archive, the oath. */
    supports: string[]
    safeguards: string[]
    leadership: Leader[]
  }
  /** The emblem section on the home page. body is Markdown. */
  symbol: { heading: string; body: string }
  /** The annual rhythm on the home page. current is the highlighted quarter, 1 to 4, or 0 for none. Always four quarters. */
  rhythm: { heading: string; intro: string; current: 0 | 1 | 2 | 3 | 4; quarters: { label: string; title: string; body: string }[] }
  navigation: { items: { label: string; href: string }[]; cta_label: string; cta_href: string }
  /** fund_notice shows with the Cooperative Fund pathway; chapters_empty when no chapter is published. */
  join: { heading: string; intro: string; pathways: Record<Pathway, { label: string; description: string }>; fund_notice: string; chapters_empty: string }
  contact: { email: string; phone: string; address: string }
  social: { links: { label: string; url: string }[] }
  seo: { title: string; description: string; image_url: string; pages: { path: string; title: string; description: string }[] }
  notice: { enabled: boolean; text: string }
}

/** Only administrators see this section, because it holds alert addresses. */
export interface NotificationSettings {
  admin_emails: string[]
  admin_phones: string[]
  confirm_submission_email: boolean
  confirm_submission_sms: boolean
  alert_submission_email: boolean
  alert_submission_sms: boolean
  alert_publish_email: boolean
  alert_publish_sms: boolean
  alert_subscriber_email: boolean
  welcome_subscriber_email: boolean
  email_subscribers_on_publish: boolean
}

export type AdminSettings = Settings & { notifications: NotificationSettings; messages: Record<MessageKey, string> }

export interface Stats {
  /** Current totals */
  content: Record<ContentStatus, number> & { total: number }
  media: number
  unread_messages: number
  subscribers: number
  /** Within the chosen period */
  period: {
    days: number
    published: number
    submissions: number
    new_subscribers: number
    email: { sent: number; simulated: number; failed: number }
    sms: { sent: number; simulated: number; failed: number }
    /** One entry a day, oldest first, zeros included */
    daily: { date: string; submissions: number; subscribers: number }[]
  }
}

export type Tally = Record<'sent' | 'failed' | 'simulated' | 'skipped', number>

export interface Thread {
  seed: number
  category: number
}

export interface Page<T> {
  items: T[]
  count: number
}
