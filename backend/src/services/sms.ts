import { env, isProduction } from '../config/env.js'
import type { Delivery } from './email.js'

const ENDPOINT = 'https://sms.arkesel.com/api/v2/sms/send'
const TIMEOUT_MS = 15_000

/** Sends one text to many people in a single request, and says what happened to each number. */
export type SendSms = (recipients: string[], message: string) => Promise<Map<string, Delivery>>

/** Failures that happen before a request leaves this machine, so nothing can have been sent. */
const NEVER_LEFT = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN'])

/** `data` is a list of { recipient, id }, with one { "invalid numbers": [...] } entry when some were refused. */
interface Reply {
  status?: string
  message?: string
  data?: { recipient?: string; id?: string; 'invalid numbers'?: string[] }[]
}

const digits = (phone: string) => phone.replace(/\D/g, '')

export function createSmsSender(): SendSms {
  const same = (recipients: string[], delivery: Delivery) => new Map(recipients.map((phone) => [phone, delivery]))

  if (!env.ARKESEL_API_KEY) {
    return async (recipients, message) => {
      console.log(isProduction ? '[sms simulated] SMS is not set up, so nothing was sent.' : `\n[sms simulated] to: ${recipients.join(', ')}\n${message}\n`)
      return same(recipients, { status: 'simulated', response: { reason: 'ARKESEL_API_KEY is not set' } })
    }
  }

  return async (recipients, message) => {
    let http_status = 0
    try {
      const response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'api-key': env.ARKESEL_API_KEY, 'content-type': 'application/json' },
        body: JSON.stringify({ sender: env.ARKESEL_SENDER_ID, message, recipients: recipients.map(digits) }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      http_status = response.status
      const reply = (await response.json()) as Reply
      if (!response.ok || reply.status !== 'success') {
        const error = reply.message ?? 'The SMS service refused the message.'
        return same(recipients, { status: 'failed', response: { http_status, error } })
      }
      const entries = Array.isArray(reply.data) ? reply.data : []
      const invalid = new Set(entries.flatMap((entry) => entry['invalid numbers'] ?? []).map(digits))
      return new Map(
        recipients.map((phone): [string, Delivery] => {
          if (invalid.has(digits(phone))) {
            return [phone, { status: 'failed', response: { http_status, error: 'The SMS service says this number is not valid.' } }]
          }
          return [phone, { status: 'sent', response: { id: entries.find((entry) => entry.recipient === digits(phone))?.id ?? null } }]
        }),
      )
    } catch (error) {
      const { name, cause } = error as Error & { cause?: { code?: string } }
      const message =
        name === 'TimeoutError' ? 'The SMS service did not answer in time.'
        : http_status ? 'The SMS service sent an answer we could not read.'
        : 'We could not reach the SMS service.'
      const uncertain = !NEVER_LEFT.has(cause?.code ?? '')
      return same(recipients, { status: 'failed', response: { ...(http_status && { http_status }), error: message }, uncertain })
    }
  }
}
