import { z } from 'zod'
import { PATHWAYS } from '../../../../backend/src/shared/kinds'
import type { AdminSettings, Feature, HomePart, ThemeColour } from '../../lib/types'
import type { FormKey } from './SectionForm'
import { LOGO_COLOURS } from './themeDefaults'

const text = (max: number) => z.string().trim().max(max, `Use ${max} characters or fewer`)
const required = (max: number, message: string) => text(max).min(1, message)

const link = text(500).refine((value) => /^(\/(?!\/)|#|https:\/\/|mailto:|tel:)/.test(value), 'Use a page such as /join, or a full https:// address')
const file = text(1000).refine((value) => value === '' || /^(\/(?!\/)|https:\/\/)/.test(value), 'Choose from the library or use a full https:// address')
const email = z.string().trim().pipe(z.email('Enter an address like name@example.com'))

export const HOME_PARTS = ['counts', 'engines', 'pillars', 'rhythm', 'publications', 'symbol', 'join'] as const satisfies HomePart[]
const FEATURES = ['motion', 'compare', 'exploded', 'gravity', 'split_flap', 'liquid', 'magnetic', 'footer', 'particles', 'spotlight', 'reveal', 'join_form', 'newsletter', 'theme_switch', 'cookie_banner'] as const satisfies Feature[]

/** A list of one-line entries, none of them empty. */
const lines = (max: number, each: number, one: string) => z.array(required(each, `Fill in this ${one}, or remove it`)).max(max, `Keep this list to ${max}`)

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
    motto: text(300),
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
    ...each(['portrait_url', 'lamp_url', 'join_chapter_url', 'join_academy_url', 'join_fund_url', 'join_policy_url'], file),
    ...each(['portrait_alt', 'lamp_alt', 'join_chapter_alt', 'join_academy_alt', 'join_fund_alt', 'join_policy_alt'], text(300)),
    ...each(['join_chapter_credit', 'join_academy_credit', 'join_fund_credit', 'join_policy_credit'], text(200)),
  }).superRefine((pictures, ctx) => {
    for (const place of ['portrait', 'lamp', 'join_chapter', 'join_academy', 'join_fund', 'join_policy'] as const) described(`${place}_url`, `${place}_alt`)(pictures, ctx)
  }),
  story: z.object({
    heading: required(160, 'Add a heading'),
    intro: text(4000),
    roles: lines(8, 300, 'role'),
    shift: z.array(z.object({ from: required(120, 'Say what changes'), to: required(120, 'Say what it becomes') })).max(8),
    structure: z
      .array(z.object({ name: required(120, 'Name the layer'), role: text(300), horizon: text(60), organs: lines(12, 160, 'organ') }))
      .max(6),
    pipeline: z.array(z.object({ name: required(120, 'Name the stage'), ages: text(60), body: text(1000) })).max(8),
    supports: lines(8, 300, 'mechanism'),
    safeguards: lines(12, 300, 'safeguard'),
    leadership: z.array(z.object({ name: required(120, 'Add their name, or “To be confirmed”'), role: text(120), team: text(120), bio: text(1000), image_url: file })).max(40),
  }),
  symbol: z.object({ heading: required(160, 'Add a heading'), body: text(4000) }),
  rhythm: z.object({
    heading: required(160, 'Add a heading'),
    intro: text(600),
    current: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
    quarters: z.array(z.object({ label: required(20, 'Name the quarter, such as Q1'), title: required(120, 'Add a title'), body: text(600) })).length(4, 'Keep all four quarters'),
  }),
  navigation: z.object({
    items: z.array(z.object({ label: required(40, 'Name the link'), href: link })).min(1, 'Keep at least one link').max(8),
    cta_label: required(40, 'Name the button'),
    cta_href: link,
  }),
  join: z.object({
    heading: required(120, 'Add a heading'),
    intro: text(600),
    pathways: z.object(
      Object.fromEntries(PATHWAYS.map((key) => [key, z.object({ label: required(80, 'Name this pathway'), description: text(400) })])) as Record<
        (typeof PATHWAYS)[number],
        z.ZodObject<{ label: z.ZodString; description: z.ZodString }>
      >,
    ),
    fund_notice: required(400, 'Keep this notice: it says no money is collected on this site'),
    chapters_empty: required(200, 'Say what shows when no chapter is listed'),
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
    alert_subscriber_email: z.boolean(),
    welcome_subscriber_email: z.boolean(),
    email_subscribers_on_publish: z.boolean(),
  }),
}
