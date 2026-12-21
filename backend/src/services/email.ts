import { Resend } from 'resend'
import { env } from '../config/env.js'
import type { DeliveryStatus } from '../store/types.js'

export interface Delivery {
  status: DeliveryStatus
  response: Record<string, unknown>
}

export interface Email {
  to: string
  subject: string
  /** Plain text. Blank lines separate paragraphs. */
  text: string
}

export type SendEmail = (email: Email) => Promise<Delivery>

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

export function renderHtml(text: string): string {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 18px">${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
    .join('')
  return `<!doctype html><html lang="en"><body style="margin:0;padding:32px 16px;background:#F4EFE6">
<table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#FAF7F2;border:1px solid #DFD7C8">
<tr><td style="padding:28px 32px;border-bottom:1px solid #DFD7C8;font:600 26px Georgia,serif;color:#1A1715">RAU-PAM</td></tr>
<tr><td style="padding:32px;font:16px/1.65 Helvetica,Arial,sans-serif;color:#1A1715">${paragraphs}</td></tr>
<tr><td style="padding:20px 32px;border-top:1px solid #DFD7C8;font:13px/1.5 Helvetica,Arial,sans-serif;color:#635B53">Real African Union, the Pan-African Mandate</td></tr>
</table></body></html>`
}

export function createEmailSender(): SendEmail {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) {
    return async ({ to, subject, text }) => {
      console.log(`\n[email simulated] to: ${to}\nsubject: ${subject}\n${text}\n`)
      return { status: 'simulated', response: { reason: 'RESEND_API_KEY or RESEND_FROM_EMAIL is not set' } }
    }
  }
  const resend = new Resend(env.RESEND_API_KEY)
  return async ({ to, subject, text }) => {
    try {
      const { data, error } = await resend.emails.send({
        from: env.RESEND_FROM_EMAIL,
        to,
        subject,
        text,
        html: renderHtml(text),
      })
      return error
        ? { status: 'failed', response: { error: error.message } }
        : { status: 'sent', response: { id: data.id } }
    } catch (error) {
      return { status: 'failed', response: { error: (error as Error).message } }
    }
  }
}
