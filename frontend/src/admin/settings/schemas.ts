import { z } from 'zod'
import type { AdminSettings, Feature, HomePart, ThemeColour } from '../../lib/types'
import type { FormKey } from './SectionForm'
import { LOGO_COLOURS } from './themeDefaults'

const text = (max: number) => z.string().trim().max(max, `Use ${max} characters or fewer`)
const required = (max: number, message: string) => text(max).min(1, message)

const link = text(500).refine((value) => /^(\/(?!\/)|#|https:\/\/|mailto:|tel:)/.test(value), 'Use a page such as /join, or a full https:// address')
const file = text(1000).refine((value) => value === '' || /^(\/(?!\/)|https:\/\/)/.test(value), 'Choose from the library or use a full https:// address')
const email = z.string().trim().pipe(z.email('Enter an address like name@example.com'))

export const HOME_PARTS = ['emblem', 'divided', 'story', 'initiatives', 'updates', 'gallery', 'join'] as const satisfies HomePart[]
const FEATURES = ['motion', 'compare', 'exploded', 'gravity', 'split_flap', 'liquid', 'magnetic', 'particles', 'spotlight', 'reveal', 'join_form', 'newsletter', 'theme_switch'] as const satisfies Feature[]

/** One rule for many fields. */
const each = <K extends string, T extends z.ZodType>(names: readonly K[], rule: T) => Object.fromEntries(names.map((name) => [name, rule])) as Record<K, T>
const colour = z.string().trim().toLowerCase().regex(/^#[0-9a-f]{6}$/, 'Use six letters or numbers after the #, such as #ab421c')

/** A picture chosen here needs words of its own, because the original ones describe the original picture. */
const described =
  <Url extends string, Alt extends string>(url: Url, alt: Alt) =>
  (value: Record<Url | Alt, string>, ctx: z.RefinementCtx) => {
    if (value[url] && !value[alt]) ctx.addIssue({ code: 'custom', path: [alt], message: 'Say what the picture shows, for people who cannot see it' })
  }

/** The same limits as backend/src/services/settings.ts, so most mistakes show before saving. */
export const schemas: { [K in FormKey]: z.ZodType<AdminSettings[K], AdminSettings[K]> } = {
  brand: z.object({
    name: required(60, 'Add the short name'),
    full_name: required(120, 'Add the full name'),
    strapline: text(160),
    tagline: text(160),
    logo_url: file,
    favicon_url: file,
    default_theme: z.enum(['system', 'light', 'dark']),
  }),
  hero: z.object({
    headline: required(120, 'Add a headline'),
    subtitle: text(400),
    mission: text(600),
    image_url: file,
    image_alt: text(300),
    primary_label: required(40, 'Name the button'),
    primary_href: link,
    secondary_label: text(40),
    secondary_href: link,
  }).superRefine(described('image_url', 'image_alt')),
  sections: z.object({ ...each(HOME_PARTS, z.boolean()), order: z.array(z.enum(HOME_PARTS)).max(HOME_PARTS.length) }),
  features: z.object(each(FEATURES, z.boolean())),
  theme: z.object({
    ...each(Object.keys(LOGO_COLOURS) as ThemeColour[], colour),
    display_font: z.enum(['cormorant', 'playfair', 'lora', 'jakarta']),
    body_font: z.enum(['jakarta', 'inter', 'source']),
  }),
  pictures: z.object({
    sketch_url: file,
    ...each(['portrait_url', 'story_left_url', 'story_right_url', 'story_hands_url', 'lamp_url'], file),
    ...each(['portrait_alt', 'story_left_alt', 'story_right_alt', 'story_hands_alt', 'lamp_alt'], text(300)),
  }).superRefine((pictures, ctx) => {
    for (const place of ['portrait', 'story_left', 'story_right', 'story_hands', 'lamp'] as const) described(`${place}_url`, `${place}_alt`)(pictures, ctx)
  }),
  story: z.object({
    heading: required(160, 'Add a heading'),
    body: text(8000),
    mission: text(2000),
    vision: text(2000),
    leadership: z.array(z.object({ name: required(120, 'Add their name'), role: text(120), bio: text(1000), image_url: file })).max(30),
  }),
  navigation: z.object({
    items: z.array(z.object({ label: required(40, 'Name the link'), href: link })).min(1, 'Keep at least one link').max(8),
    cta_label: required(40, 'Name the button'),
    cta_href: link,
  }),
  join: z.object({
    heading: required(120, 'Add a heading'),
    intro: text(600),
    categories: z
      .array(required(60, 'Name this choice'))
      .min(1, 'Keep at least one choice')
      .max(8)
      .superRefine((names, ctx) => {
        names.forEach((name, i) => {
          if (name && names.indexOf(name) !== i) ctx.addIssue({ code: 'custom', path: [i], message: 'This choice is already in the list' })
        })
      }),
  }),
  contact: z.object({ email: z.union([z.literal(''), email], 'Enter an address like name@example.com'), phone: text(30), address: text(300) }),
  social: z.object({
    links: z.array(z.object({ label: required(40, 'Name the network'), url: z.string().trim().pipe(z.url({ protocol: /^https$/, error: 'Use a full https:// address' })) })).max(10),
  }),
  seo: z.object({
    title: required(70, 'Add a title'),
    description: text(200),
    image_url: file,
    pages: z.array(z.object({ path: z.string(), title: text(70), description: text(200) })).max(30),
  }),
  notice: z.object({ enabled: z.boolean(), text: text(300) }).refine((notice) => !notice.enabled || notice.text, { path: ['text'], message: 'Write the notice, or switch it off' }),
  notifications: z.object({
    admin_emails: z.array(email).max(10),
    admin_phones: z.array(required(30, 'Add a number')).max(10),
    confirm_submission_email: z.boolean(),
    confirm_submission_sms: z.boolean(),
    alert_submission_email: z.boolean(),
    alert_submission_sms: z.boolean(),
    alert_publish_email: z.boolean(),
    alert_publish_sms: z.boolean(),
    welcome_subscriber_email: z.boolean(),
    email_subscribers_on_publish: z.boolean(),
  }),
}
