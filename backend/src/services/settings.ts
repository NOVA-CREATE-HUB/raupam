import { isDeepStrictEqual } from 'node:util'
import { z } from 'zod'
import { env } from '../config/env.js'
import { HttpError } from '../middleware/error.js'
import { DuplicateError, type Profile, type SiteSetting, type Store } from '../store/types.js'
import { JOIN_PICTURES } from '../shared/join-pictures.js'
import { PATHWAYS, type Pathway } from '../shared/kinds.js'
import { MESSAGES, wordProblem, WORDS, type MessageKey, type Word, type WordKey } from '../shared/words.js'
import { isGhanaian, normalisePhone } from './phone.js'

const text = (max: number) => z.string().trim().max(max)
const required = (max: number) => text(max).min(1)

/** "https://" alone passes a look at its first letters, but breaks every page that shows it. */
const parses = (v: string) => !v.startsWith('https:') || URL.canParse(v)

/** Only these forms are allowed, which rules out javascript: links. */
export const link = z
  .string()
  .trim()
  .max(500)
  .refine((v) => /^(\/(?!\/)|#|https:\/\/|mailto:|tel:)/.test(v) && parses(v), 'Use a page such as /join, or a full https:// address')

export const assetUrl = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => v === '' || (/^(\/(?!\/)|https:\/\/)/.test(v)) && parses(v), 'Choose from the library or use a full https:// address')

/** Any part of a catalogue may be sent. Wording that is the same as the original is not stored. */
const wording = <K extends string>(catalogue: Record<K, Word>) =>
  z.record(z.string(), z.string().trim().max(2000)).transform((given, ctx) => {
    const kept: Partial<Record<K, string>> = {}
    for (const [key, value] of Object.entries(given)) {
      if (!Object.hasOwn(catalogue, key)) continue
      const word = catalogue[key as K]
      const message = wordProblem(word, value)
      if (message) ctx.addIssue({ code: 'custom', path: [key], message })
      else if (value !== word.value) kept[key as K] = value
    }
    return kept
  })

const originals = <K extends string>(catalogue: Record<K, Word>) =>
  Object.fromEntries(Object.entries<Word>(catalogue).map(([key, { value }]) => [key, value])) as Record<K, string>

const HOME_PARTS = ['counts', 'engines', 'pillars', 'rhythm', 'publications', 'symbol', 'join'] as const
type HomePart = (typeof HOME_PARTS)[number]
const isHomePart = (part: unknown): part is HomePart => HOME_PARTS.includes(part as HomePart)

const lines = (max: number, each: number) => z.array(required(each)).max(max)
const pathway = z.object({ label: required(80), description: text(400) })

const colour = z.string().trim().toLowerCase().regex(/^#[0-9a-f]{6}$/, 'Use a colour such as #ab421c')

/** Public sections. Anyone can read these. */
const publicSchemas = {
  brand: z.object({
    name: required(60),
    full_name: required(120),
    strapline: text(160),
    tagline: text(160),
    /** The second line in the footer. */
    motto: text(300).default(''),
    logo_url: assetUrl,
    favicon_url: assetUrl,
    default_theme: z.enum(['system', 'light', 'dark']),
  }),
  hero: z.object({
    headline: required(120),
    subtitle: text(400),
    mission: text(600),
    image_url: assetUrl,
    image_alt: text(300),
    primary_label: required(40),
    primary_href: link,
    secondary_label: text(40),
    secondary_href: link,
  }),
  sections: z.object({
    counts: z.boolean().default(true),
    engines: z.boolean().default(true),
    pillars: z.boolean().default(true),
    rhythm: z.boolean().default(true),
    publications: z.boolean().default(true),
    symbol: z.boolean().default(true),
    join: z.boolean().default(true),
    /**
     * Top to bottom under the opening. Parts left out go last, so an older list still shows
     * everything, and names of parts the home page no longer has are dropped.
     */
    order: z
      .array(z.unknown())
      .max(20)
      .transform((order): HomePart[] => [...new Set([...order.filter(isHomePart), ...HOME_PARTS])]),
  }),
  /** Switched off, each effect leaves its words and pictures in place, without the movement. */
  features: z.object({
    /** Off, the whole public site keeps still, as it does for people who ask their device for less movement. */
    motion: z.boolean(),
    compare: z.boolean(),
    exploded: z.boolean(),
    gravity: z.boolean(),
    split_flap: z.boolean(),
    liquid: z.boolean(),
    magnetic: z.boolean(),
    /** The footer arrives tall and draws in once it is reached. */
    footer: z.boolean(),
    particles: z.boolean(),
    spotlight: z.boolean(),
    reveal: z.boolean(),
    join_form: z.boolean(),
    newsletter: z.boolean(),
    theme_switch: z.boolean(),
  }),
  theme: z.object({
    display_font: z.enum(['cormorant', 'playfair', 'lora', 'jakarta']),
    body_font: z.enum(['jakarta', 'inter', 'source']),
    ground: colour,
    surface: colour,
    ink: colour,
    muted: colour,
    line: colour,
    accent: colour,
    dark_ground: colour,
    dark_surface: colour,
    dark_ink: colour,
    dark_muted: colour,
    dark_line: colour,
    dark_accent: colour,
    gold: colour,
    sun: colour,
    leaf: colour,
  }),
  /** Blank means "use the artwork supplied with the site". */
  pictures: z.object({
    sketch_url: assetUrl,
    portrait_url: assetUrl,
    portrait_alt: text(300),
    /** Beside each way to join. `credit` names the photographer where the licence asks for it. */
    join_chapter_url: assetUrl,
    join_chapter_alt: text(300),
    join_chapter_credit: text(200),
    join_academy_url: assetUrl,
    join_academy_alt: text(300),
    join_academy_credit: text(200),
    join_fund_url: assetUrl,
    join_fund_alt: text(300),
    join_fund_credit: text(200),
    join_policy_url: assetUrl,
    join_policy_alt: text(300),
    join_policy_credit: text(200),
    lamp_url: assetUrl,
    lamp_alt: text(300),
  }),
  words: wording<WordKey>(WORDS),
  /** The About page. An empty list hides its part. */
  story: z.object({
    heading: required(160),
    intro: text(4000),
    roles: lines(8, 300),
    shift: z.array(z.object({ from: required(120), to: required(120) })).max(8),
    structure: z
      .array(z.object({ name: required(120), role: text(300), horizon: text(60), organs: lines(12, 160) }))
      .max(6),
    pipeline: z.array(z.object({ name: required(120), ages: text(60), body: text(1000) })).max(8),
    supports: lines(8, 300),
    safeguards: lines(12, 300),
    leadership: z
      .array(z.object({ name: required(120), role: text(120), team: text(120).default(''), bio: text(1000), image_url: assetUrl }))
      .max(40),
  }),
  /** "Our symbol" on the home page. body is Markdown. */
  symbol: z.object({ heading: required(160), body: text(4000) }),
  /** The annual rhythm on the home page: always four quarters, and the one under way, or 0. */
  rhythm: z.object({
    heading: required(160),
    intro: text(600),
    current: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
    quarters: z.array(z.object({ label: required(20), title: required(120), body: text(600) })).length(4, 'Keep all four quarters'),
  }),
  navigation: z.object({
    items: z.array(z.object({ label: required(40), href: link })).min(1).max(8),
    cta_label: required(40),
    cta_href: link,
  }),
  join: z.object({
    heading: required(120),
    intro: text(600),
    pathways: z.object(Object.fromEntries(PATHWAYS.map((key) => [key, pathway])) as Record<Pathway, typeof pathway>),
    fund_notice: required(400),
    chapters_empty: required(200),
  }),
  contact: z.object({
    email: z.union([z.literal(''), z.email()]),
    phone: text(30),
    address: text(300),
  }),
  social: z.object({
    links: z.array(z.object({ label: required(40), url: z.url({ protocol: /^https$/ }) })).max(10),
  }),
  seo: z.object({
    title: required(70),
    description: text(200),
    image_url: assetUrl,
    pages: z
      .array(z.object({ path: z.string().regex(/^\/[a-z0-9/-]*$/), title: text(70), description: text(200) }))
      .max(30),
  }),
  notice: z.object({ enabled: z.boolean(), text: text(300) }),
}

const alertPhone = z.string().transform((value, ctx) => {
  const phone = normalisePhone(value)
  if (phone && isGhanaian(phone)) return phone
  ctx.addIssue({ code: 'custom', message: 'Alerts by text work with Ghanaian numbers, such as 024 123 4567' })
  return z.NEVER
})

/** Never sent to visitors: it holds the addresses that alerts go to. */
const notificationSchema = z.object({
  admin_emails: z.array(z.string().trim().toLowerCase().pipe(z.email('Enter an address like name@example.com'))).max(10),
  admin_phones: z.array(alertPhone).max(10),
  confirm_submission_email: z.boolean(),
  confirm_submission_sms: z.boolean(),
  alert_submission_email: z.boolean(),
  alert_submission_sms: z.boolean(),
  alert_publish_email: z.boolean(),
  alert_publish_sms: z.boolean(),
  welcome_subscriber_email: z.boolean(),
  email_subscribers_on_publish: z.boolean(),
})

export const settingSchemas = { ...publicSchemas, notifications: notificationSchema, messages: wording<MessageKey>(MESSAGES) }

type PublicKey = keyof typeof publicSchemas
export type SettingKey = keyof typeof settingSchemas
export type Settings = { [K in Exclude<PublicKey, 'words'>]: z.infer<(typeof publicSchemas)[K]> } & { words: Record<WordKey, string> }
export type NotificationSettings = z.infer<typeof notificationSchema>
export type Messages = Record<MessageKey, string>
export type AdminSettings = Settings & { notifications: NotificationSettings; messages: Messages }

const isPublicKey = (key: string): key is PublicKey => Object.hasOwn(publicSchemas, key)
export const isSettingKey = (key: string): key is SettingKey => Object.hasOwn(settingSchemas, key)

/** What the CMS calls each section. Shown in the activity list and in messages. */
export const SETTING_TITLES: Record<SettingKey, string> = {
  brand: 'Brand',
  hero: 'Home opening',
  sections: 'Home sections',
  words: 'Site wording',
  theme: 'Colours and fonts',
  features: 'Effects and features',
  pictures: 'Pictures',
  messages: 'Automatic messages',
  story: 'About page',
  symbol: 'Our symbol',
  rhythm: 'Annual rhythm',
  navigation: 'Navigation',
  join: 'Join page',
  contact: 'Contact details',
  social: 'Social links',
  seo: 'Search and sharing',
  notice: 'Sample notice',
  notifications: 'Notifications',
}

/**
 * Used until an administrator saves something else. Wording about RAU-PAM comes from the mandate
 * and the Constitution's preamble; names that are not yet known say "To be confirmed".
 */
export const defaultSettings: Settings = {
  brand: {
    name: 'RAU-PAM',
    full_name: 'Real African Union – The Pan-African Mandate',
    // The header shows the short name only, so the strapline would repeat the full name.
    strapline: '',
    tagline: 'Rewiring the African Mind',
    motto: 'Discipline as our method. Production as our foundation. Integrity as our ethic. Unity as our horizon.',
    logo_url: '',
    favicon_url: '',
    default_theme: 'system',
  },
  hero: {
    headline: 'Building the institutions that will outlive us.',
    subtitle:
      'The Real African Union – The Pan-African Mandate forms disciplined leaders, builds productive economies and turns the vision of African unity into a working architecture of cooperation.',
    mission: 'With discipline as our method, production as our foundation, integrity as our ethic, and unity as our horizon.',
    image_url: '',
    image_alt:
      'Mural of two silhouetted figures clasping hands over a map of Africa, inside a heart woven from kente cloth: the emblem of the Real African Union.',
    primary_label: 'Explore the 12 pillars',
    primary_href: '/work',
    secondary_label: 'Join a chapter',
    secondary_href: '/join?path=chapter',
  },
  sections: { counts: true, engines: true, pillars: true, rhythm: true, publications: true, symbol: true, join: true, order: [...HOME_PARTS] },
  features: {
    motion: true,
    compare: true,
    exploded: true,
    gravity: true,
    split_flap: true,
    liquid: true,
    magnetic: true,
    footer: true,
    particles: true,
    spotlight: true,
    reveal: true,
    join_form: true,
    newsletter: true,
    theme_switch: true,
  },
  // Measured from the supplied logo. Only the linen ground and the tints are added.
  theme: {
    display_font: 'cormorant',
    body_font: 'jakarta',
    ground: '#f4efe6',
    surface: '#faf7f2',
    ink: '#2c0605',
    muted: '#6b4a42',
    line: '#e2d5c5',
    accent: '#ab421c',
    dark_ground: '#1a0403',
    dark_surface: '#3a0d0a',
    dark_ink: '#f4efe6',
    dark_muted: '#c4aa9e',
    dark_line: '#4a211a',
    dark_accent: '#e37c03',
    gold: '#e1b44b',
    sun: '#fbab05',
    leaf: '#2b6332',
  },
  pictures: {
    sketch_url: '',
    portrait_url: '',
    portrait_alt: 'The emblem of the Real African Union, drawn in points of colour: two figures clasp hands inside a heart of woven cloth.',
    join_chapter_url: '',
    join_chapter_alt: JOIN_PICTURES.chapter.alt,
    join_chapter_credit: JOIN_PICTURES.chapter.credit,
    join_academy_url: '',
    join_academy_alt: JOIN_PICTURES.academy.alt,
    join_academy_credit: JOIN_PICTURES.academy.credit,
    join_fund_url: '',
    join_fund_alt: JOIN_PICTURES.fund.alt,
    join_fund_credit: JOIN_PICTURES.fund.credit,
    join_policy_url: '',
    join_policy_alt: JOIN_PICTURES.policy.alt,
    join_policy_credit: JOIN_PICTURES.policy.credit,
    lamp_url: '',
    lamp_alt: 'The whole mural of the Real African Union: two figures clasp hands over a map of Africa, inside a heart of woven cloth.',
  },
  words: originals<WordKey>(WORDS),
  story: {
    heading: 'A permanent institution for the long work.',
    intro: `RAU-PAM is a permanent platform, established by its members, for forming disciplined leaders, building productive economies and realising a sovereign, integrated continent. It answers the unfinished task of African liberation, which our generation has inherited.

Political independence is incomplete without economic capacity, lasting institutions and ethical public leadership. Africa's future will not be secured by aspiration alone, but by the steady development of capable men and women who can govern systems, manage resources and advance the common good across generations.

The Constitution establishes RAU-PAM as:`,
    roles: [
      'a school for the formation of continentally conscious leaders',
      'a platform for cooperative economic advancement',
      'a laboratory for governance and institutional innovation',
      'a network for the practical realization of African unity',
    ],
    shift: [
      { from: 'Protest', to: 'Institutions' },
      { from: 'Donor dependency', to: 'Self-funded industries' },
      { from: 'One-off conferences', to: 'An annual operating rhythm' },
      { from: 'Founder-centred leadership', to: 'A leadership pipeline' },
    ],
    structure: [
      {
        name: 'Continental Council',
        role: 'The brain: doctrine and continuity',
        horizon: '25 years and beyond',
        organs: ['Policy & Strategy Institute', 'Civilizational Research Unit', 'Data & Intelligence Observatory', 'Treasury'],
      },
      {
        name: 'National chapters',
        role: 'The execution engine',
        horizon: '7–10 years',
        organs: ['Leadership Academy', 'Economic & Innovation Hub', 'Policy Lab', 'Cultural & Media Unit'],
      },
      {
        name: 'Campus and high-school chapters',
        role: 'The replication engine',
        horizon: '2–4 years',
        organs: ['Study circles', 'Community food projects', 'Investment cooperatives', 'Debates', 'Parliament and AU simulations', 'Startups'],
      },
    ],
    pipeline: [
      { name: 'Consciousness Formation', ages: '15–20', body: 'Study circles on African history, global power, ethics and service, tied to community projects.' },
      {
        name: 'Technical & Professional Competence',
        ages: '18–25',
        body: 'Strategic disciplines (agriculture, AI and data, law and policy, economics, engineering, public health, media), mentoring and internships.',
      },
      { name: 'Community & Institutional Command', ages: 'Mid 20s to early 30s', body: 'Running cooperatives, campaigns, startups and national programmes with budgets and evaluation.' },
      {
        name: 'National Power Deployment',
        ages: 'Late 20s to 40s',
        body: 'Service in parliament, civil service, city government, regulators, media and strategic industries, backed by policy labs.',
      },
      { name: 'Continental & Global Strategic Leadership', ages: '35+', body: 'AU, regional blocs, global negotiation platforms, continental financial institutions.' },
    ],
    supports: [
      'Mentorship chain: each Stage 1 member is mentored by a member at Stage 3 or higher',
      'Performance archive',
      'Ethical oath, renewed at every stage',
    ],
    safeguards: ['A constitution from day one', 'Term limits', 'An independent audit unit', 'Internal democracy', 'Formal succession'],
    leadership: [
      { name: 'To be confirmed', role: 'Chair', team: 'Continental Council', bio: '', image_url: '' },
      { name: 'To be confirmed', role: 'Lead', team: 'Doctrine & Civilizational Research Directorate', bio: '', image_url: '' },
      { name: 'To be confirmed', role: 'Lead', team: 'Leadership Formation & Deployment Command', bio: '', image_url: '' },
      { name: 'To be confirmed', role: 'Lead', team: 'Economic Strategy & Capital Allocation Unit', bio: '', image_url: '' },
      { name: 'To be confirmed', role: 'Lead', team: 'Operations & Systems Engineering Unit', bio: '', image_url: '' },
      { name: 'To be confirmed', role: 'Lead', team: 'Technology & Digital Infrastructure Unit', bio: '', image_url: '' },
      { name: 'To be confirmed', role: 'Lead', team: 'Media, Culture & Narrative Strategy Unit', bio: '', image_url: '' },
      { name: 'To be confirmed', role: 'Lead', team: 'Political Strategy & Government Relations Unit', bio: '', image_url: '' },
      { name: 'To be confirmed', role: 'Lead', team: 'Ethics, Audit & Institutional Integrity Office', bio: '', image_url: '' },
      { name: 'To be confirmed', role: 'Lead', team: 'Diaspora & Global Alliances Directorate', bio: '', image_url: '' },
    ],
  },
  symbol: {
    heading: 'Our symbol',
    body: `Two figures stand at the same height, eye to eye, their hands locked at the centre of a heart woven from kente. Behind their hands lies the continent: one shape, with no borders drawn.

Kente is woven in narrow strips, one at a time, then sewn edge to edge until the cloth is strong enough to wear. The emblem carries the work of the institution in one picture.`,
  },
  rhythm: {
    heading: 'The annual rhythm',
    intro: 'An annual operating rhythm in place of one-off conferences. Every member moves through the same cycle: Study, Serve, Build, Lead, Teach.',
    current: 0,
    quarters: [
      { label: 'Q1', title: 'Ideology and leadership training', body: '' },
      { label: 'Q2', title: 'Community deployment and projects', body: '' },
      { label: 'Q3', title: 'Economic production and venture building', body: '' },
      { label: 'Q4', title: 'Continental Congress and policy publication', body: '' },
    ],
  },
  navigation: {
    items: [
      { label: 'About', href: '/about' },
      { label: 'Our work', href: '/work' },
      { label: 'Programmes', href: '/programmes' },
      { label: 'Publications', href: '/publications' },
      { label: 'Library', href: '/library' },
      { label: 'Constitution', href: '/constitution' },
    ],
    cta_label: 'Join',
    cta_href: '/join',
  },
  join: {
    heading: 'There is a place for you in the mandate.',
    intro:
      'Contact us here. Choose the pathway that fits you and the form asks only what that pathway needs. Your message reaches the Secretariat, and only administrators can read your details.',
    pathways: {
      chapter: {
        label: 'Join a campus or high-school chapter',
        description: 'Stage 1 of the leadership pipeline: study circles on African history, ethics and service, tied to community projects.',
      },
      academy: {
        label: 'Apply to the Leadership Academy',
        description: 'Stages 2 and 3 of the pipeline: technical and professional competence, then running cooperatives, campaigns and programmes.',
      },
      fund: {
        label: 'Register interest in the Cooperative Fund',
        description: 'Part of the economic engine: the Cooperative Fund, the Diaspora Capital Network and the Venture Studio.',
      },
      policy: {
        label: 'Policy, partnership or press',
        description: 'For institutions: model laws, policy advisory, media accreditation and partnerships.',
      },
    },
    fund_notice: 'Registering interest is not an offer of investment and no money is collected on this site.',
    chapters_empty: 'Chapters will be listed here as they register.',
  },
  contact: { email: '', phone: '', address: '' },
  social: { links: [] },
  seo: {
    title: 'RAU-PAM | Real African Union – The Pan-African Mandate',
    description: 'A permanent platform for forming disciplined leaders, building productive economies and realising a sovereign, integrated Africa.',
    image_url: '',
    pages: [
      { path: '/about', title: 'About | RAU-PAM', description: 'The mandate, structure, leadership pipeline and safeguards of the Real African Union – The Pan-African Mandate.' },
      { path: '/work', title: 'Our work | RAU-PAM', description: 'The 12 foundational pillars, the economic engine, the four training modules, and rituals and culture.' },
      { path: '/programmes', title: 'Programmes | RAU-PAM', description: 'Programmes organised under the 12 foundational pillars.' },
      { path: '/publications', title: 'Publications | RAU-PAM', description: 'Position papers, the State of Africa Report, policy blueprints and Continental Congress news.' },
      { path: '/library', title: 'Library | RAU-PAM', description: 'The Canon Library, films and podcasts, field photography and the mural.' },
      { path: '/join', title: 'Join | RAU-PAM', description: 'Join a chapter, apply to the Leadership Academy, register interest in the Cooperative Fund, or write to the Secretariat.' },
    ],
  },
  notice: {
    enabled: true,
    text: 'Prototype. Entries marked “Sample” stand in for programmes, people and publications RAU-PAM has yet to confirm.',
  },
}

/** Subscribers are only written to automatically once somebody has chosen to switch that on. */
const defaultNotifications: NotificationSettings = {
  admin_emails: env.ADMIN_NOTIFY_EMAIL.toLowerCase().split(',').map((address) => address.trim()).filter(Boolean),
  admin_phones: [],
  confirm_submission_email: true,
  confirm_submission_sms: true,
  alert_submission_email: true,
  alert_submission_sms: false,
  alert_publish_email: false,
  alert_publish_sms: false,
  welcome_subscriber_email: true,
  email_subscribers_on_publish: false,
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * A stored section, read field by field against today's shape. Fields the section no longer has
 * (such as the story's old body, mission and vision, or join.categories) are left out; a field that
 * is missing or no longer fits, such as an older list of home parts, falls back to its default.
 */
function tolerant(key: string, stored: Record<string, unknown>, fallback: Record<string, unknown>): Record<string, unknown> {
  const schema = (settingSchemas as Record<string, z.ZodType>)[key]
  if (!(schema instanceof z.ZodObject)) return { ...fallback, ...stored }
  return Object.fromEntries(
    Object.entries(schema.shape as Record<string, z.ZodType>).map(([field, check]) => {
      if (!Object.hasOwn(stored, field)) return [field, fallback[field]]
      const parsed = check.safeParse(stored[field])
      return [field, parsed.success ? parsed.data : fallback[field]]
    }),
  )
}

const merge = <T extends object>(defaults: T, rows: SiteSetting[]): T => {
  const merged = structuredClone(defaults) as Record<string, Record<string, unknown>>
  for (const { key, value } of rows) {
    if (Object.hasOwn(merged, key) && isRecord(value)) merged[key] = tolerant(key, value, merged[key]!)
  }
  return merged as T
}

/** What visitors may see. */
export async function readSettings(store: Store): Promise<Settings> {
  return merge(defaultSettings, (await store.list('site_settings')).rows)
}

const adminSettings = (rows: SiteSetting[]): AdminSettings =>
  merge({ ...defaultSettings, notifications: defaultNotifications, messages: originals<MessageKey>(MESSAGES) }, rows)

export async function readAdminSettings(store: Store): Promise<AdminSettings> {
  return adminSettings((await store.list('site_settings')).rows)
}

const stale = () =>
  new HttpError(409, 'Someone else changed this section while you had it open. Nothing was saved. Reload it to see their changes, then make yours again.')

/**
 * Replaces a section. Row level security relies on is_public, so it is set on every write. With
 * `previous`, the section as the person last saw it, it only saves if nobody has changed it since.
 */
export async function writeSetting(store: Store, key: SettingKey, value: Record<string, unknown>, actor: Profile, previous?: unknown): Promise<SiteSetting> {
  const row = { value, is_public: isPublicKey(key), updated_by: actor.user_id }
  const isChecked = previous !== undefined
  const { rows } = await store.list('site_settings', { where: { key }, limit: 1 })
  if (isChecked && !isDeepStrictEqual(previous, adminSettings(rows)[key])) throw stale()

  if (rows[0]) {
    // Matching on the time refuses the second of two people who save at the same moment.
    const saved = await store.update('site_settings', { key, ...(isChecked && { updated_at: rows[0].updated_at }) }, row)
    if (saved) return saved
    if (isChecked) throw stale()
  }
  try {
    return await store.insert('site_settings', { key, ...row })
  } catch (error) {
    if (!(error instanceof DuplicateError)) throw error
    // Somebody else saved this section for the first time a moment ago.
    if (isChecked) throw stale()
    return (await store.update('site_settings', { key }, row))!
  }
}
