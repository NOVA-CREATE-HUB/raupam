import { z } from 'zod'
import type { Store } from '../store/types.js'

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

export const settingSchemas = {
  brand: z.object({
    name: required(60),
    full_name: required(120),
    strapline: text(160),
    tagline: text(160),
    logo_url: assetUrl,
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

export type SettingKey = keyof typeof settingSchemas
export type Settings = { [K in SettingKey]: z.infer<(typeof settingSchemas)[K]> }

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
    default_theme: 'system',
  },
  hero: {
    headline: 'African unity, in love.',
    subtitle:
      'Two people, one cloth, and a continent held between their hands. This is the Real African Union: the Pan-African Mandate.',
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
    body: `Look at the emblem before you read a word. Nobody in it stands alone. Two figures face each other at the same height, and the only thing they hold is each other's hands.

Around them runs a single band of woven cloth. It crosses itself, passes over and under, and comes back as a heart. Kente is made the same way: narrow strips, woven one at a time, then sewn edge to edge until they are strong enough to wear.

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

export async function readSettings(store: Store): Promise<Settings> {
  const { rows } = await store.list('site_settings')
  const merged = structuredClone(defaultSettings) as Record<string, object>
  for (const { key, value } of rows) {
    if (isSettingKey(key)) merged[key] = { ...merged[key], ...value }
  }
  return merged as unknown as Settings
}

export async function writeSetting(store: Store, key: SettingKey, value: Record<string, unknown>) {
  const updated = await store.update('site_settings', { key }, { value })
  return updated ?? (await store.insert('site_settings', { key, value }))
}
