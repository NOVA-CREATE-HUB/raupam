import { clientOrigins } from '../config/env.js'
import type { ContentItem, Submission } from '../store/types.js'
import { contrast } from '../shared/contrast.js'
import { fill } from '../shared/fill.js'
import { readableAnswers, type SubscriberAbout } from '../shared/kinds.js'
import type { Messages, Settings } from './settings.js'

type Brand = Settings['brand']

/** The name an automatic message speaks under, with the colours and wording chosen for it. */
export interface Voice {
  brand: Brand
  theme: Settings['theme']
  messages: Messages
  /** Names each join pathway. Older messages carry a category of their own. */
  join?: Pick<Settings['join'], 'pathways'>
}

/** What a message is about, in words: the pathway's label, or an older message's own category. */
const about = ({ join }: Pick<Voice, 'join'>, category: string) =>
  (join?.pathways && Object.hasOwn(join.pathways, category) ? join.pathways[category as keyof typeof join.pathways].label : '') || category

export interface RenderedEmail {
  subject: string
  text: string
  html: string
}

/** Links in messages always point at the first address in CLIENT_URL. */
export const siteUrl = (path: string) => new URL(path, `${clientOrigins[0]}/`).href
export const unsubscribeUrl = (token: string) => siteUrl(`/unsubscribe?token=${encodeURIComponent(token)}`)

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const oneLine = (value: string) => value.replace(/\s+/g, ' ').trim()

/**
 * The form sends mail to whatever address is typed into it, so nothing but a plain first name is
 * repeated back. Otherwise it could be used to send advertising to strangers.
 */
const firstName = (fullName: string) => {
  const name = fullName.trim().split(/\s+/)[0] ?? ''
  return /^[\p{L}\p{M}'’-]{1,30}$/u.test(name) ? name : ''
}

const SANS = "'Plus Jakarta Sans',Helvetica,Arial,sans-serif"
const SERIF = "'Cormorant Garamond',Georgia,'Times New Roman',serif"

interface Layout {
  subject: string
  heading?: string
  image?: { url: string; alt: string }
  /** Plain text. Blank lines separate paragraphs. */
  body: string
  action?: { label: string; url: string }
  /** Small print under the message. */
  note?: string
  unsubscribe?: { line: string; label: string; url: string }
}

/** Every email uses this one frame: a plain page, a light sheet, thin rules and flat colour, in the site's own light colours. */
function layout({ brand, theme }: Omit<Voice, 'messages'>, { subject: rawSubject, heading, image, body, action, note, unsubscribe }: Layout): RenderedEmail {
  const subject = oneLine(rawSubject)
  const onButton = contrast(theme.accent, '#ffffff') >= 4.5 ? '#ffffff' : '#14100e'
  const signature = [brand.full_name, brand.strapline].filter(Boolean).join(', ')

  const text = [heading, body, action && `${action.label}: ${action.url}`, note, signature, unsubscribe && [unsubscribe.line, `${unsubscribe.label}: ${unsubscribe.url}`].filter(Boolean).join('\n')]
    .filter(Boolean)
    .join('\n\n')

  const row = (style: string, content: string) => `<tr><td style="${style}">${content}</td></tr>`
  const paragraphs = body
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 18px">${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
    .join('')

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:${theme.ground}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${theme.ground}"><tr><td align="center" style="padding:40px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${theme.surface};border:1px solid ${theme.line};text-align:left">
${row(`padding:24px 36px;border-bottom:1px solid ${theme.gold};font:600 26px/1.2 ${SERIF};color:${theme.ink}`, escapeHtml(brand.name))}
${image ? row('padding:0;font-size:0', `<img src="${escapeHtml(image.url)}" alt="${escapeHtml(image.alt)}" width="558" style="display:block;width:100%;height:auto;border:0;font:14px/1.5 ${SANS};color:${theme.muted}">`) : ''}
${heading ? row(`padding:36px 36px 0;font:600 34px/1.15 ${SERIF};color:${theme.ink}`, `<h1 style="margin:0;font:inherit">${escapeHtml(heading)}</h1>`) : ''}
${row(`padding:${heading ? 20 : 36}px 36px ${action || note ? 6 : 18}px;font:16px/1.65 ${SANS};color:${theme.ink}`, paragraphs)}
${action ? row(`padding:4px 36px 34px;font:600 15px/1 ${SANS}`, `<a href="${escapeHtml(action.url)}" style="display:inline-block;padding:16px 26px;background:${theme.accent};color:${onButton};text-decoration:none">${escapeHtml(action.label)}</a>`) : ''}
${note ? row(`padding:0 36px 32px;font:14px/1.6 ${SANS};color:${theme.muted}`, escapeHtml(note).replace(/\n/g, '<br>')) : ''}
${row(
  `padding:22px 36px;border-top:1px solid ${theme.line};font:13px/1.6 ${SANS};color:${theme.muted}`,
  escapeHtml(signature) +
    (unsubscribe
      ? `<br>${escapeHtml(unsubscribe.line)} <a href="${escapeHtml(unsubscribe.url)}" style="color:${theme.ink};text-decoration:underline">${escapeHtml(unsubscribe.label)}</a>`
      : ''),
)}
</table></td></tr></table></body></html>`

  return { subject, text, html }
}

// ----------------------------------------------------------------- emails
// The wording comes from the CMS: Settings, Automatic messages.

export const submissionConfirmation = ({ brand, theme, messages, join }: Voice, { full_name, category }: Submission) =>
  layout({ brand, theme }, {
    subject: messages['confirm.subject'],
    heading: messages['confirm.heading'],
    body: fill(messages['confirm.body'], { name: firstName(full_name) || messages['confirm.no_name'], site: brand.name, category: about({ join }, category) }),
    action: { label: messages['confirm.button'], url: siteUrl('/') },
    note: messages['confirm.note'],
  })

/** The pathway's answers, one per line, for staff. */
const answers = (details: Submission['details']) => readableAnswers(details).map(({ label, value }) => `${label}: ${value}`).join('\n')

export const submissionAlert = ({ brand, theme, messages, join }: Voice, { full_name, email, phone, category, message, details }: Submission) => {
  const subject = fill(messages['alert.subject'], { category: about({ join }, category) })
  const extra = answers(details)
  return layout({ brand, theme }, {
    subject,
    heading: subject,
    body: `${full_name}\n${email}\n${phone || 'No phone number'}${extra ? `\n${extra}` : ''}\n\n${message || '(no message)'}`,
    action: { label: messages['alert.button'], url: siteUrl('/admin/messages') },
  })
}

/** For staff: somebody new is on the list, with what they told us on a join form if they used one. */
export const subscriberAlert = ({ brand, theme }: Voice, { email }: { email: string }, about: SubscriberAbout | undefined) => {
  const subject = `New subscriber: ${email}`
  const lines = about
    ? [about.full_name, email, about.phone || 'No phone number', about.country && `Country: ${about.country}`, `Wrote about: ${about.pathway}`]
    : [email, 'Signed up with the form at the foot of the site, so only the email address is known.']
  return layout({ brand, theme }, {
    subject,
    heading: subject,
    body: lines.filter(Boolean).join('\n'),
    action: { label: 'Open Subscribers', url: siteUrl('/admin/subscribers') },
  })
}

/** The way out, at the foot of every email to subscribers. */
const wayOut = (messages: Messages, url: string) => ({ line: messages['welcome.leave'], label: messages['welcome.leave_link'], url })

export const publishAlert = ({ brand, theme, messages }: Voice, { title, summary }: ContentItem, url: string) =>
  layout({ brand, theme }, {
    subject: fill(messages['published.subject'], { title }),
    heading: title,
    body: [messages['published.body'], summary].filter(Boolean).join('\n\n'),
    action: { label: messages['published.button'], url },
  })

export const announcement = ({ brand, theme, messages }: Voice, item: ContentItem, url: string, unsubscribe: string) =>
  layout({ brand, theme }, {
    subject: item.title,
    heading: item.title,
    image: item.image_url ? { url: siteUrl(item.image_url), alt: item.image_alt } : undefined,
    body: item.summary || fill(messages['announce.body'], { site: brand.name }),
    action: { label: messages['announce.button'], url },
    unsubscribe: wayOut(messages, unsubscribe),
  })

export const subscriberWelcome = ({ brand, theme, messages }: Voice, unsubscribe: string) =>
  layout({ brand, theme }, {
    subject: fill(messages['welcome.subject'], { site: brand.name }),
    heading: messages['welcome.heading'],
    body: fill(messages['welcome.body'], { site: brand.name }),
    note: messages['welcome.note'],
    unsubscribe: wayOut(messages, unsubscribe),
  })

export const passwordReset = ({ brand, theme, messages }: Voice, url: string) =>
  layout({ brand, theme }, {
    subject: fill(messages['reset.subject'], { site: brand.name }),
    heading: messages['reset.heading'],
    body: messages['reset.body'],
    action: { label: messages['reset.button'], url },
    note: messages['reset.note'],
  })

/** Whatever a member of staff wrote. */
export const staffMessage = ({ brand, theme, messages }: Voice, subject: string, message: string, unsubscribe?: string) =>
  layout({ brand, theme }, { subject, body: message, unsubscribe: unsubscribe ? wayOut(messages, unsubscribe) : undefined })

// ------------------------------------------------------------ text messages

export const submissionConfirmationSms = ({ brand, messages }: Voice, { full_name }: Submission) =>
  fill(messages['confirm.sms'], { name: firstName(full_name) || messages['confirm.no_name'], site: brand.name })

export const submissionAlertSms = ({ brand, messages, join }: Voice, { category }: Submission) =>
  fill(messages['alert.sms'], { site: brand.name, category: about({ join }, category) })

export const publishAlertSms = ({ brand, messages }: Voice, { title }: ContentItem, url: string) =>
  fill(messages['published.sms'], { site: brand.name, title: title.length > 80 ? `${title.slice(0, 79)}…` : title, url })
