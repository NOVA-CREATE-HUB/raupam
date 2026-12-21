import { env } from '../config/env.js'
import type { Channel, DeliveryStatus, Store, Submission } from '../store/types.js'
import type { Delivery, SendEmail } from './email.js'
import { isGhanaian } from './phone.js'
import type { SendSms } from './sms.js'

const SMS_COOLDOWN_MS = 10 * 60 * 1000
const EMAIL_GAP_MS = 550 // Resend allows two requests a second.

export type Tally = Record<DeliveryStatus, number>

export function createComms(store: Store, email: SendEmail, sms: SendSms) {
  async function log(channel: Channel, recipient: string, subject: string, { status, response }: Delivery) {
    await store.insert('communication_logs', {
      channel,
      recipient,
      subject_or_type: subject,
      status,
      provider_response: response,
    })
    return status
  }

  async function sendEmail(to: string, subject: string, text: string) {
    return log('email', to, subject, await email({ to, subject, text }))
  }

  async function sendSms(recipients: string[], message: string, type: string) {
    const delivery = await sms(recipients, message)
    for (const recipient of recipients) await log('sms', recipient, type, delivery)
    return delivery.status
  }

  /**
   * The public form decides who gets this text, so it is limited to Ghanaian numbers and
   * one message per number every ten minutes. Otherwise it could be used to run up a bill.
   */
  async function confirmBySms({ phone, full_name }: Submission) {
    if (!phone || !isGhanaian(phone)) return false
    const recent = await store.count('communication_logs', {
      where: { channel: 'sms', recipient: phone },
      since: new Date(Date.now() - SMS_COOLDOWN_MS).toISOString(),
    })
    if (recent > 0) return false
    const name = full_name.split(/\s+/)[0]!.slice(0, 30)
    const status = await sendSms(
      [phone],
      `Thank you, ${name}. RAU-PAM has your message and your thread is in the cloth. We will be in touch.`,
      'Submission confirmation',
    )
    return status === 'sent'
  }

  return {
    async confirmSubmission(submission: Submission) {
      const emailStatus = await sendEmail(
        submission.email,
        'Your thread is in the cloth',
        `Dear ${submission.full_name},\n\nThank you for writing to RAU-PAM about “${submission.category}”. Your message has reached us and someone will read it.\n\nYour message:\n${submission.message || '(no message)'}\n\nIf you did not send this, you can ignore this email.`,
      )
      const smsSent = await confirmBySms(submission)
      await store.update('submissions', { id: submission.id }, { email_sent: emailStatus === 'sent', sms_sent: smsSent })
      if (env.ADMIN_NOTIFY_EMAIL) {
        await sendEmail(
          env.ADMIN_NOTIFY_EMAIL,
          `New submission: ${submission.category}`,
          `${submission.full_name}\n${submission.email}\n${submission.phone || 'No phone number'}\n\n${submission.message || '(no message)'}`,
        )
      }
    },

    async welcomeSubscriber(email: string) {
      await sendEmail(
        email,
        'You are on the RAU-PAM list',
        'Thank you for subscribing. We will write when there is something worth reading.\n\nTo stop receiving these emails, reply with the word “unsubscribe”.',
      )
    },

    async emailMany(recipients: string[], subject: string, message: string): Promise<Tally> {
      const tally: Tally = { sent: 0, failed: 0, simulated: 0 }
      for (const [i, recipient] of recipients.entries()) {
        const status = await sendEmail(recipient, subject, message)
        tally[status] += 1
        if (status !== 'simulated' && i < recipients.length - 1) await new Promise((r) => setTimeout(r, EMAIL_GAP_MS))
      }
      return tally
    },

    async smsMany(recipients: string[], message: string): Promise<Tally> {
      const status = await sendSms(recipients, message, recipients.length > 1 ? 'Broadcast' : 'Reply')
      return { sent: 0, failed: 0, simulated: 0, [status]: recipients.length }
    },
  }
}

export type Comms = ReturnType<typeof createComms>
