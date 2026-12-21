import { z } from 'zod'
import { env } from '../config/env.js'
import { DuplicateError, type Profile, type SiteSetting, type Store } from '../store/types.js'
import { isGhanaian, normalisePhone } from './phone.js'

const text = (max: number) => z.string().trim().max(max)
const required = (max: number) => text(max).min(1)

/** Only these forms are allowed, which rules out javascript: links. */
export const link = z
  .string()
  .trim()
  .max(500)
  .refine((v) => /^(\/(?!\/)|#|https:\/\/|mailto:|tel:)/.test(v), 'Use a page such as /join, or a full https:// address')

export const assetUrl = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => v === '' || /^(\/(?!\/)|https:\/\/)/.test(v), 'Choose from the library or use a full https:// address')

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
  }),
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

export const settingSchemas = { ...publicSchemas, notifications: notificationSchema }

type PublicKey = keyof typeof publicSchemas
export type SettingKey = keyof typeof settingSchemas
export type Settings = { [K in PublicKey]: z.infer<(typeof publicSchemas)[K]> }
export type NotificationSettings = z.infer<typeof notificationSchema>
export type AdminSettings = Settings & { notifications: NotificationSettings }

const isPublicKey = (key: string): key is PublicKey => Object.hasOwn(publicSchemas, key)
export const isSettingKey = (key: string): key is SettingKey => Object.hasOwn(settingSchemas, key)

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
  sections: { emblem: true, story: true, initiatives: true, updates: true, gallery: true, join: true },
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
      'Write to us, offer your time or make a pledge. Every message adds one strip to the cloth on this page. Only the colour of your strip is public, never your details.',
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

export async function readAdminSettings(store: Store): Promise<AdminSettings> {
  return merge({ ...defaultSettings, notifications: defaultNotifications }, (await store.list('site_settings')).rows)
}

/** Replaces a section. Row level security relies on is_public, so it is set on every write. */
export async function writeSetting(store: Store, key: SettingKey, value: Record<string, unknown>, actor: Profile): Promise<SiteSetting> {
  const row = { value, is_public: isPublicKey(key), updated_by: actor.user_id }
  const save = () => store.update('site_settings', { key }, row)
  const saved = await save()
  if (saved) return saved
  try {
    return await store.insert('site_settings', { key, ...row })
  } catch (error) {
    // Somebody else saved this section for the first time a moment ago.
    if (error instanceof DuplicateError) return (await save())!
    throw error
  }
}
