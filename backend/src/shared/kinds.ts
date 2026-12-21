/**
 * The kinds of content, what each is called, where it lives on the public site, and the fields only
 * it has (kept in `details`). The API, the site and the CMS all read this file. It imports nothing,
 * so the browser can too.
 *
 * Two kinds keep their older internal names: an `initiative` is shown as a programme and a `story`
 * as a publication. Their old addresses redirect.
 */

export const KINDS = {
  page: { one: 'Page', many: 'Pages', path: '' },
  initiative: { one: 'Programme', many: 'Programmes', path: '/programmes' },
  story: { one: 'Publication', many: 'Publications', path: '/publications' },
  gallery: { one: 'Library item', many: 'Library', path: '/library' },
  pillar: { one: 'Pillar', many: 'Pillars', path: '/work/pillars' },
  engine: { one: 'Production engine', many: 'Production engines', path: '/work' },
  economic_layer: { one: 'Economic layer', many: 'Economic engine', path: '/work' },
  decade: { one: 'Sector priority', many: 'Sector priorities', path: '/work' },
  module: { one: 'Training module', many: 'Training modules', path: '/work' },
  ritual: { one: 'Ritual', many: 'Rituals and culture', path: '/work' },
  chapter: { one: 'Chapter', many: 'Chapters', path: '/join' },
  canon: { one: 'Canon entry', many: 'Canon Library', path: '/library' },
} as const

export type Kind = keyof typeof KINDS
export const KIND_NAMES = Object.keys(KINDS) as Kind[]

/** Kinds that have a page of their own at `${path}/${slug}`. The rest are shown inside a larger page. */
export const OWN_PAGE: readonly Kind[] = ['page', 'initiative', 'story', 'gallery', 'pillar']

/** The public address of one item. A page sits at the top level; kinds without a page of their own link to their section. */
export const itemPath = (type: Kind, slug: string) =>
  type === 'page' ? `/${slug}` : OWN_PAGE.includes(type) ? `${KINDS[type].path}/${slug}` : `${KINDS[type].path}#${slug}`

/** Kinds that name the pillar they belong to, in `pillar_id`. */
export const PILLAR_LINKED: readonly Kind[] = ['initiative', 'story']

export const PUBLICATION_TYPES = {
  position_paper: 'Position paper',
  annual_report: 'Annual report',
  policy_blueprint: 'Policy blueprint',
  congress_news: 'Congress news',
  note: 'Note',
} as const
export type PublicationType = keyof typeof PUBLICATION_TYPES

export const CHAPTER_LEVELS = {
  continental: 'Continental',
  national: 'National',
  campus: 'Campus',
  high_school: 'High school',
} as const
export type ChapterLevel = keyof typeof CHAPTER_LEVELS

/** The Library's tabs. Canon entries are their own kind; the rest are gallery items. */
export const LIBRARY_COLLECTIONS = {
  film: 'Films and podcasts',
  field: 'Field photography',
  mural: 'The mural',
} as const
export type LibraryCollection = keyof typeof LIBRARY_COLLECTIONS

export interface PillarDetails {
  /** 1 to 12. Pillars are listed in this order. */
  number: number
  mission: string
  structures: string[]
  deployment: string
  metric: string
}
export interface EngineDetails {
  purpose: string
  institutions: string[]
  outputs: string[]
  metric: string
}
/** Economic layers, sector priorities, rituals: the title is the name and the summary the description. */
export interface DecadeDetails {
  /** Shown before the title, such as "First decade". */
  decade: string
  sectors: string[]
}
export interface ModuleDetails {
  purpose: string
  contents: string[]
}
export interface ChapterDetails {
  level: Exclude<ChapterLevel, 'continental'>
  country: string
  contact_email: string
}
export interface ProgrammeDetails {
  level: ChapterLevel | ''
}
export interface PublicationDetails {
  kind: PublicationType
  /** At most one published item is the flagship; publishing another as flagship clears the first. */
  flagship: boolean
}
export interface GalleryDetails {
  collection: LibraryCollection
}
/** A canon entry's PDF, if any, is its `media_url`. */
export type CanonDetails = Record<string, never>

export interface DetailsByKind {
  page: Record<string, never>
  initiative: ProgrammeDetails
  story: PublicationDetails
  gallery: GalleryDetails
  pillar: PillarDetails
  engine: EngineDetails
  economic_layer: Record<string, never>
  decade: DecadeDetails
  module: ModuleDetails
  ritual: Record<string, never>
  chapter: ChapterDetails
  canon: CanonDetails
}

/** The four ways to join, in the order the join page offers them. `?path=` uses these keys. */
export const PATHWAYS = ['chapter', 'academy', 'fund', 'policy'] as const
export type Pathway = (typeof PATHWAYS)[number]
/** Short names for staff: lists, filters, the export and the activity list. The public wording is in Settings, Join page. */
export const PATHWAY_NAMES: Record<Pathway, string> = {
  chapter: 'Chapter',
  academy: 'Leadership Academy',
  fund: 'Cooperative Fund',
  policy: 'Policy, partnership or press',
}
/** What a message is about. One sent before the pathways keeps the topic it was sent with. */
/** What a subscriber told us on their newest join message, for staff only. */
export interface SubscriberAbout {
  full_name: string
  phone: string
  country: string
  pathway: string
  message_id: string
}

export const pathwayName = (category: string) => (Object.hasOwn(PATHWAY_NAMES, category) ? PATHWAY_NAMES[category as Pathway] : category)

export const SCHOOL_LEVELS = { high_school: 'High school', undergraduate: 'Undergraduate', postgraduate: 'Postgraduate' } as const
export const ACADEMY_TRACKS = {
  statecraft: 'Statecraft',
  technology: 'Technology and data',
  economics: 'Economics and ventures',
  policy: 'Policy and law',
  culture: 'Culture and media',
} as const
export const FUND_INTERESTS = { cooperative_fund: 'Cooperative Fund', diaspora_network: 'Diaspora Capital Network', venture_studio: 'Venture Studio' } as const
export const POLICY_REQUESTS = {
  model_law: 'Model law',
  policy_advisory: 'Policy advisory',
  media_accreditation: 'Media accreditation',
  partnership: 'Partnership',
} as const

/** What a join message carries beyond name, email, phone and message. Stored in `submissions.details`. */
export type PathwayDetails =
  | { pathway: 'chapter'; country: string; school: string; level: keyof typeof SCHOOL_LEVELS; under_18: boolean; guardian_name: string; guardian_email: string; guardian_consent: boolean }
  | { pathway: 'academy'; country: string; track: keyof typeof ACADEMY_TRACKS; stage: string }
  | { pathway: 'fund'; country: string; interests: (keyof typeof FUND_INTERESTS)[] }
  | { pathway: 'policy'; country: string; organisation: string; request: keyof typeof POLICY_REQUESTS }

const ANSWER_LABELS: Record<string, [label: string, options?: Record<string, string>]> = {
  country: ['Country'],
  school: ['School or campus'],
  level: ['Level', SCHOOL_LEVELS],
  under_18: ['Under 18'],
  guardian_name: ['Parent or guardian'],
  guardian_email: ['Parent or guardian’s email'],
  guardian_consent: ['Parent or guardian agrees'],
  track: ['Track', ACADEMY_TRACKS],
  stage: ['Current stage'],
  interests: ['Interested in', FUND_INTERESTS],
  organisation: ['Organisation'],
  request: ['Request', POLICY_REQUESTS],
}

/** The answers in `submissions.details` as staff read them, for the alert email and the export. Empty ones are left out. */
export function readableAnswers(details: Record<string, unknown> = {}): { key: string; label: string; value: string }[] {
  return Object.entries(details).flatMap(([key, value]) => {
    if (key === 'pathway' || value === '' || value === null || value === undefined) return []
    if (key === 'guardian_consent' && details.under_18 !== true) return []
    const [label, options] = ANSWER_LABELS[key] ?? [key.replace(/_/g, ' ')]
    const say = (one: unknown) => (typeof one === 'boolean' ? (one ? 'yes' : 'no') : (options?.[String(one)] ?? String(one)))
    const text = Array.isArray(value) ? value.map(say).join(', ') : say(value)
    return text ? [{ key, label, value: text }] : []
  })
}
