import { createHash } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import { Resend } from 'resend'
import { env, isProduction } from '../config/env.js'

export interface Delivery {
  status: 'sent' | 'failed' | 'simulated'
  /** Kept in the log. Never holds the message itself. */
  response: Record<string, unknown>
  /** The provider never gave a clear answer, so the message may have gone out. */
  uncertain?: boolean
  /** The provider answered, and will not take this one message. Others may still go through. */
  refused?: boolean
}

export interface Email {
  to: string
  subject: string
  text: string
  html: string
  headers?: Record<string, string>
  /** Resend refuses to send twice with the same key for 24 hours. */
  idempotencyKey: string
}

export type SendEmail = (email: Email) => Promise<Delivery>

const GAP_MS = 550 // Resend allows two requests a second.
const TIMEOUT_MS = 15_000
const RATE_LIMIT_WAIT_MS = 1_500
const ATTEMPTS = 3

const UNCLEAR = new Set(['application_error', 'internal_server_error', 'concurrent_idempotent_requests', 'invalid_idempotent_request'])

export function createEmailSender(): SendEmail {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) {
    return async ({ to, subject, text }) => {
      // Logs of a live site are kept and widely read, so they never hold a message or an address.
      console.log(isProduction ? '[email simulated] Email is not set up, so nothing was sent.' : `\n[email simulated] to: ${to}\nsubject: ${subject}\n${text}\n`)
      return { status: 'simulated', response: { reason: 'RESEND_API_KEY or RESEND_FROM_EMAIL is not set' } }
    }
  }
  const resend = new Resend(env.RESEND_API_KEY)

  let nextTurn = Promise.resolve()
  /**
   * Spaces out every email this server sends, whichever request asked for it. The gap runs from the
   * moment the previous one really started, so a busy server cannot bunch them up.
   */
  function myTurn(): Promise<void> {
    const turn = nextTurn
    nextTurn = turn.then(() => wait(GAP_MS))
    return turn
  }

  return async ({ idempotencyKey, ...email }) => {
    const key = createHash('sha256').update(idempotencyKey).digest('hex')
    for (let attempt = 1; ; attempt++) {
      await myTurn()
      const signal = AbortSignal.timeout(TIMEOUT_MS)
      const { data, error } = await resend.emails.send({ from: env.RESEND_FROM_EMAIL, ...email }, { idempotencyKey: key, signal })
      if (!error) return { status: 'sent', response: { id: data.id } }
      if (error.name === 'rate_limit_exceeded' && attempt < ATTEMPTS) {
        await wait(RATE_LIMIT_WAIT_MS * attempt)
        continue
      }
      return {
        status: 'failed',
        response: { error: signal.aborted ? 'The email service did not answer in time.' : error.message, code: error.name },
        uncertain: UNCLEAR.has(error.name),
        refused: error.statusCode === 400 || error.statusCode === 422 || error.name === 'invalid_idempotent_request',
      }
    }
  }
}
