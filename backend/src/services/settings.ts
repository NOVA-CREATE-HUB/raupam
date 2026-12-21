import { isDeepStrictEqual } from 'node:util'
import { z } from 'zod'
import { env } from '../config/env.js'
import { HttpError } from '../middleware/error.js'
import { DuplicateError, type Profile, type SiteSetting, type Store } from '../store/types.js'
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

const HOME_PARTS = ['emblem', 'divided', 'story', 'initiatives', 'updates', 'gallery', 'join'] as const
type HomePart = (typeof HOME_PARTS)[number]

const colour = z.string().trim().toLowerCase().regex(/^#[0-9a-f]{6}$/, 'Use a colour such as #ab421c')

/** Public sections. Anyone can read these. */
const publicSchemas = {
  brand: z.object({
    name: required(60),
    full_name: required(120),
    strapline: text(160),
    tagline: text(160),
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
    emblem: z.boolean(),
    story: z.boolean(),
    initiatives: z.boolean(),
    updates: z.boolean(),
    gallery: z.boolean(),
    join: z.boolean(),
    divided: z.boolean(),
    /** Top to bottom under the opening. Parts left out go last, so an older list still shows everything. */
    order: z
      .array(z.enum(HOME_PARTS))
      .max(HOME_PARTS.length)
      .transform((order): HomePart[] => [...new Set([...order, ...HOME_PARTS])]),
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
    story_left_url: assetUrl,
    story_left_alt: text(300),
    story_right_url: assetUrl,
    story_right_alt: text(300),
    story_hands_url: assetUrl,
    story_hands_alt: text(300),
    lamp_url: assetUrl,
    lamp_alt: text(300),
  }),
  words: wording<WordKey>(WORDS),
  story: z.object({
    heading: required(160),
    body: text(8000),
    mission: text(2000),
    vision: text(2000),
    leadership: z
      .array(z.object({ name: required(120), role: text(120), bio: text(1000), image_url: assetUrl }))
      .max(30),
  }),
  navigation: z.object({
    items: z.array(z.object({ label: required(40), href: link })).min(1).max(8),
    cta_label: required(40),
    cta_href: link,
  }),
  join: z.object({
    heading: required(120),
    intro: text(600),
    categories: z.array(required(60)).min(1).max(8),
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
  story: 'Story and leadership',
  navigation: 'Navigation',
  join: 'Join form',
  contact: 'Contact details',
  social: 'Social links',
  seo: 'Search and sharing',
  notice: 'Sample notice',
  notifications: 'Notifications',
}

/**
 * Used until an administrator saves something else. The wording only describes the supplied
 * name, tagline and artwork; the organisation's own facts are still to be confirmed.
 */
export const defaultSettings: Settings = {
  brand: {
    name: 'RAU-PAM',
    full_name: 'Real African Union',
    strapline: 'The Pan-African Mandate',
    tagline: 'Rewiring the African Mind',
    logo_url: '',
    favicon_url: '',
    default_theme: 'system',
  },
  hero: {
    headline: 'African unity, in love.',
    subtitle:
      'Two people, one cloth, and a continent behind their joined hands. This is the Real African Union: the Pan-African Mandate.',
    mission: '',
    image_url: '',
    image_alt:
      'Mural of two silhouetted figures clasping hands over a map of Africa, inside a heart woven from kente cloth. Lettering reads: African Union, Unity in Love.',
    primary_label: 'Add your thread',
    primary_href: '/join',
    secondary_label: 'Read the story',
    secondary_href: '/story',
  },
  sections: { emblem: true, divided: true, story: true, initiatives: true, updates: true, gallery: true, join: true, order: [...HOME_PARTS] },
  features: {
    motion: true,
    compare: true,
    exploded: true,
    gravity: true,
    split_flap: true,
    liquid: true,
    magnetic: true,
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
    portrait_alt: 'Two figures clasp hands inside a heart of woven cloth, drawn in points of colour.',
    story_left_url: '',
    story_left_alt: 'Detail of the mural: the left-hand figure in profile, edged in orange.',
    story_right_url: '',
    story_right_alt: 'Detail of the mural: the right-hand figure in profile, edged in green.',
    story_hands_url: '',
    story_hands_alt: 'Detail of the mural: two hands clasped over a gold map of Africa.',
    lamp_url: '',
    lamp_alt: 'The whole mural: two figures clasp hands over a map of Africa, inside a heart of woven cloth, above the words African Union, Unity in Love.',
  },
  words: originals<WordKey>(WORDS),
  story: {
    heading: 'A union starts between two people.',
    body: `Look at the emblem before you read a word. Nobody in it stands alone. Two figures face each other at the same height, fingers locked, with a hand at each back.

Between them, woven cloth crosses itself, passes over and under, and forms a heart. Kente is made in narrow strips, woven one at a time, then sewn edge to edge until they are strong enough to wear.

That is the idea carried in the name. **Real African Union** is about people before institutions, and **rewiring the African mind** begins with how we see the person across from us.`,
    mission: '',
    vision: '',
    leadership: [],
  },
  navigation: {
    items: [
      { label: 'Story', href: '/story' },
      { label: 'Initiatives', href: '/initiatives' },
      { label: 'Updates', href: '/updates' },
      { label: 'Gallery', href: '/gallery' },
      { label: 'Contact', href: '/join' },
    ],
    cta_label: 'Add your thread',
    cta_href: '/join',
  },
  join: {
    heading: 'Add your thread',
    intro:
      'Contact us here. Ask a question, offer your time or make a pledge. Every message adds one strip to the cloth on this page. Only the colour of your strip is public, never your details.',
    categories: ['Pledge for unity', 'Volunteer', 'Partnership', 'General enquiry'],
  },
  contact: { email: '', phone: '', address: '' },
  social: { links: [] },
  seo: {
    title: 'RAU-PAM: Real African Union, the Pan-African Mandate',
    description: 'African unity, in love. Real African Union, the Pan-African Mandate: rewiring the African mind.',
    image_url: '',
    pages: [],
  },
  notice: {
    enabled: true,
    text: 'Demonstration site. Entries marked “Sample” stand in for content RAU-PAM has yet to confirm.',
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

const merge = <T extends object>(defaults: T, rows: SiteSetting[]): T => {
  const merged = structuredClone(defaults) as Record<string, object>
  for (const { key, value } of rows) {
    if (Object.hasOwn(merged, key)) merged[key] = { ...merged[key], ...value }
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
