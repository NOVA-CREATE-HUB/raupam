import { env } from '../config/env.js'
import type { Delivery } from './email.js'

const ENDPOINT = 'https://sms.arkesel.com/api/v2/sms/send'

export type SendSms = (recipients: string[], message: string) => Promise<Delivery>

export function createSmsSender(): SendSms {
  if (!env.ARKESEL_API_KEY) {
    return async (recipients, message) => {
      console.log(`\n[sms simulated] to: ${recipients.join(', ')}\n${message}\n`)
      return { status: 'simulated', response: { reason: 'ARKESEL_API_KEY is not set' } }
    }
  }
  return async (recipients, message) => {
    try {
      const reply = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'api-key': env.ARKESEL_API_KEY, 'content-type': 'application/json' },
        body: JSON.stringify({
          sender: env.ARKESEL_SENDER_ID,
          message,
          recipients: recipients.map((phone) => phone.replace('+', '')),
        }),
        signal: AbortSignal.timeout(15_000),
      })
      const body = (await reply.json().catch(() => ({}))) as Record<string, unknown>
      const accepted = reply.ok && body.status === 'success'
      return { status: accepted ? 'sent' : 'failed', response: { http_status: reply.status, ...body } }
    } catch (error) {
      return { status: 'failed', response: { error: (error as Error).message } }
    }
  }
}
