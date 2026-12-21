import { useCallback, useRef, useState } from 'react'
import { api } from '../../lib/api'
import type { Tally } from '../../lib/types'

export type Channel = 'email' | 'sms'
export interface Outgoing {
  channel: Channel
  recipients: string[]
  subject: string
  message: string
  /** An announcement, which the server keeps from people who left or are under 18, however short the list. */
  broadcast?: boolean
}

export const BATCH = 100
/** The server spaces emails 550 ms apart, as the provider requires, and answers when the last one is out. */
const EMAIL_SECONDS = 0.55

export const delivered = ({ sent, simulated }: Tally) => sent + simulated > 0

/** "about 55 seconds", or nothing when it is too quick to mention. */
export function expectedTime(channel: Channel, count: number): string | null {
  const seconds = channel === 'email' ? Math.ceil(count * EMAIL_SECONDS) : 0
  if (seconds < 5) return null
  return seconds <= 90 ? `about ${seconds} seconds` : `about ${Math.ceil(seconds / 60)} minutes`
}

/**
 * Sends in groups of 100. Each group keeps its key until the message changes, so trying again
 * after a lost connection cannot deliver the same message twice.
 */
export function useSender() {
  const attempt = useRef({ content: '', keys: [] as string[] })
  const [progress, setProgress] = useState<{ batch: number; batches: number }>()

  const send = useCallback(async ({ channel, recipients, subject, message, broadcast }: Outgoing): Promise<Tally> => {
    const content = JSON.stringify([channel, recipients, subject, message])
    const batches = Math.ceil(recipients.length / BATCH)
    if (attempt.current.content !== content) {
      attempt.current = { content, keys: Array.from({ length: batches }, () => crypto.randomUUID()) }
    }
    const total: Tally = { sent: 0, failed: 0, simulated: 0, skipped: 0 }
    try {
      for (const [i, idempotency_key] of attempt.current.keys.entries()) {
        setProgress({ batch: i + 1, batches })
        const body = { recipients: recipients.slice(i * BATCH, (i + 1) * BATCH), message, idempotency_key, broadcast }
        const tally = await api.post<Tally>(`/comms/send-${channel}`, channel === 'email' ? { ...body, subject } : body)
        for (const state of Object.keys(total) as (keyof Tally)[]) total[state] += tally[state]
      }
    } finally {
      setProgress(undefined)
    }
    // A finished message is over: writing the same words again later is a new message. When everyone
    // was skipped it had already gone out, so the key stays and another click still sends nothing.
    if (total.failed === 0 && delivered(total)) attempt.current = { content: '', keys: [] }
    return total
  }, [])

  return { send, progress }
}

export const SIMULATED = 'Simulated means no email or SMS provider is connected yet: the message was written to the server log and nobody received it.'
