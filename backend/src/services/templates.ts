import { clientOrigins } from '../config/env.js'
import type { ContentItem, Submission } from '../store/types.js'
import type { Settings } from './settings.js'

export type Brand = Settings['brand']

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
  unsubscribe?: string
}

/** Every email uses this one frame: linen page, light sheet, thin rules and flat colour. */
function layout(brand: Brand, { subject: rawSubject, heading, image, body, action, note, unsubscribe }: Layout): RenderedEmail {
  const subject = oneLine(rawSubject)
  const signature = [brand.full_name, brand.strapline].filter(Boolean).join(', ')

  const text = [heading, body, action && `${action.label}: ${action.url}`, note, signature, unsubscribe && `Unsubscribe: ${unsubscribe}`]
    .filter(Boolean)
    .join('\n\n')

  const row = (style: string, content: string) => `<tr><td style="${style}">${content}</td></tr>`
  const paragraphs = body
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 18px">${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
    .join('')

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:#F4EFE6">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4EFE6"><tr><td align="center" style="padding:40px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FAF7F2;border:1px solid #E2D5C5;text-align:left">
${row(`padding:24px 36px;border-bottom:1px solid #E1B44B;font:600 26px/1.2 ${SERIF};color:#2C0605`, escapeHtml(brand.name))}
${image ? row('padding:0;font-size:0', `<img src="${escapeHtml(image.url)}" alt="${escapeHtml(image.alt)}" width="558" style="display:block;width:100%;height:auto;border:0;font:14px/1.5 ${SANS};color:#6B4A42">`) : ''}
${heading ? row(`padding:36px 36px 0;font:600 34px/1.15 ${SERIF};color:#2C0605`, `<h1 style="margin:0;font:inherit">${escapeHtml(heading)}</h1>`) : ''}
${row(`padding:${heading ? 20 : 36}px 36px ${action || note ? 6 : 18}px;font:16px/1.65 ${SANS};color:#2C0605`, paragraphs)}
${action ? row(`padding:4px 36px 34px;font:600 15px/1 ${SANS}`, `<a href="${escapeHtml(action.url)}" style="display:inline-block;padding:16px 26px;background:#AB421C;color:#FFFFFF;text-decoration:none">${escapeHtml(action.label)}</a>`) : ''}
${note ? row(`padding:0 36px 32px;font:14px/1.6 ${SANS};color:#6B4A42`, escapeHtml(note).replace(/\n/g, '<br>')) : ''}
${row(
  `padding:22px 36px;border-top:1px solid #E2D5C5;font:13px/1.6 ${SANS};color:#6B4A42`,
  escapeHtml(signature) +
    (unsubscribe
      ? `<br>You asked for these emails. <a href="${escapeHtml(unsubscribe)}" style="color:#2C0605;text-decoration:underline">Unsubscribe</a>`
      : ''),
)}
</table></td></tr></table></body></html>`

  return { subject, text, html }
}

// ----------------------------------------------------------------- emails

export const submissionConfirmation = (brand: Brand, { full_name, category }: Submission) => {
  const name = firstName(full_name)
  return layout(brand, {
    subject: 'Your thread is in the cloth',
    heading: 'Your thread is in the cloth',
    body: `Dear ${name || 'friend'},\n\nThank you for writing to ${brand.name}. Your message about “${category}” has reached us, and someone will read it.`,
    action: { label: 'See the cloth', url: siteUrl('/join') },
    note: 'If you did not send us a message, you can ignore this email.',
  })
}

export const submissionAlert = (brand: Brand, { full_name, email, phone, category, message }: Submission) =>
  layout(brand, {
    subject: `New message: ${category}`,
    heading: `New message: ${category}`,
    body: `${full_name}\n${email}\n${phone || 'No phone number'}\n\n${message || '(no message)'}`,
    action: { label: 'Open messages', url: siteUrl('/admin/messages') },
  })

export const publishAlert = (brand: Brand, { title, summary }: ContentItem, url: string) =>
  layout(brand, {
    subject: `Published: ${title}`,
    heading: title,
    body: ['This is now public on the website.', summary].filter(Boolean).join('\n\n'),
    action: { label: 'View it on the site', url },
  })

export const announcement = (brand: Brand, item: ContentItem, url: string, unsubscribe: string) =>
  layout(brand, {
    subject: item.title,
    heading: item.title,
    image: item.image_url ? { url: siteUrl(item.image_url), alt: item.image_alt } : undefined,
    body: item.summary || `There is something new from ${brand.name}.`,
    action: { label: 'Read more', url },
    unsubscribe,
  })

export const subscriberWelcome = (brand: Brand, unsubscribe: string) =>
  layout(brand, {
    subject: `You are on the ${brand.name} list`,
    heading: 'You are on the list',
    body: 'Thank you for subscribing. We will write when there is something worth reading.',
    note: 'If this was not you, use the link below and we will not write again.',
    unsubscribe,
  })

export const passwordReset = (brand: Brand, url: string) =>
  layout(brand, {
    subject: `Reset your ${brand.name} password`,
    heading: 'Choose a new password',
    body: 'Someone asked to reset the password for this account. The link works once and expires in an hour.',
    action: { label: 'Choose a new password', url },
    note: 'If you did not ask for this, ignore this email. Your password stays as it is.',
  })

/** Whatever a member of staff wrote. */
export const staffMessage = (brand: Brand, subject: string, message: string, unsubscribe?: string) =>
  layout(brand, { subject, body: message, unsubscribe })

// ------------------------------------------------------------ text messages

export const submissionConfirmationSms = (brand: Brand, { full_name }: Submission) => {
  const name = firstName(full_name)
  return `Thank you${name && `, ${name}`}. ${brand.name} has your message and your thread is in the cloth. We will be in touch.`
}

export const submissionAlertSms = (brand: Brand, { category }: Submission) =>
  `${brand.name}: a new message about ${category} is waiting in the CMS.`

export const publishAlertSms = (brand: Brand, { title }: ContentItem, url: string) =>
  `${brand.name}: “${title.length > 80 ? `${title.slice(0, 79)}…` : title}” is now public. ${url}`
