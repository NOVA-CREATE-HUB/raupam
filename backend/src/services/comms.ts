import { pathOf } from '../site.js'
import {
  DuplicateError,
  listAll,
  type Channel,
  type CommunicationLog,
  type ContentItem,
  type Profile,
  type Store,
  type Submission,
  type Subscriber,
} from '../store/types.js'
import type { Delivery, SendEmail } from './email.js'
import { isGhanaian } from './phone.js'
import { readAdminSettings } from './settings.js'
import type { SendSms } from './sms.js'
import * as templates from './templates.js'

const SMS_COOLDOWN_MS = 10 * 60 * 1000
/** Resend remembers a key for 24 hours. Past that, repeating an unclear send could deliver twice. */
const EMAIL_KEY_LIFE_MS = 23 * 60 * 60 * 1000
/** After this many unclear answers in a row the provider is down, so the rest are not attempted. */
const GIVE_UP_AFTER = 3

type Outcome = Delivery['status'] | 'skipped'
export type Tally = Record<Outcome, number>

const emptyTally = (): Tally => ({ sent: 0, failed: 0, simulated: 0, skipped: 0 })

interface Message {
  /** Shown in the log. */
  subject: string
  event: string
  /** The same key never delivers to the same person twice. */
  key: string
  actor?: Profile
}

interface Broadcast {
  recipients: string[]
  message: string
  key: string
  actor: Profile
}

export function createComms(store: Store, email: SendEmail, sms: SendSms) {
  // ------------------------------------------------------ claim, send, record

  /**
   * Reserves a message for this caller, or returns null when it must not be sent (again).
   * A row left 'pending' by a crash stays claimed: nobody knows whether it went out.
   */
  async function claim(channel: Channel, recipient: string, { subject, event, key, actor }: Message): Promise<CommunicationLog | null> {
    const idempotency_key = `${key}:${channel}:${recipient}`
    try {
      return await store.insert('communication_logs', {
        channel, recipient, event, idempotency_key, subject_or_type: subject, status: 'pending', created_by: actor?.user_id ?? null,
      })
    } catch (error) {
      if (!(error instanceof DuplicateError)) throw error
    }
    const [previous] = (await store.list('communication_logs', { where: { idempotency_key }, limit: 1 })).rows
    if (!previous || !mayRetry(previous)) return null
    // Matching on the old status lets only one of several simultaneous retries through.
    return store.update('communication_logs', { id: previous.id, status: 'failed' }, { status: 'pending', subject_or_type: subject })
  }

  function mayRetry({ status, channel, provider_response, created_at }: CommunicationLog) {
    if (status !== 'failed') return false
    if (!provider_response.uncertain) return true
    return channel === 'email' && Date.now() - Date.parse(created_at) < EMAIL_KEY_LIFE_MS
  }

  const record = ({ id }: CommunicationLog, { status, response, uncertain }: Delivery) =>
    store.update('communication_logs', { id }, { status, provider_response: { ...response, ...(uncertain && { uncertain }) } })

  async function deliverEmail(
    to: string,
    content: templates.RenderedEmail,
    message: Omit<Message, 'subject'>,
    unsubscribe?: string,
  ): Promise<{ status: Outcome; uncertain?: boolean }> {
    const claimed = await claim('email', to, { ...message, subject: content.subject })
    if (!claimed) return { status: 'skipped' }
    const delivery = await email({
      to,
      ...content,
      ...(unsubscribe && { headers: { 'List-Unsubscribe': `<${unsubscribe}>` } }),
      idempotencyKey: claimed.idempotency_key!,
    })
    await record(claimed, delivery)
    return delivery
  }

  async function deliverSms(recipients: string[], text: string, message: Message): Promise<Tally> {
    const tally = emptyTally()
    const claimed: CommunicationLog[] = []
    for (const phone of recipients) {
      const row = await claim('sms', phone, message)
      if (row) claimed.push(row)
      else tally.skipped += 1
    }
    if (claimed.length === 0) return tally
    const deliveries = await sms(claimed.map((row) => row.recipient), text)
    for (const row of claimed) {
      const delivery = deliveries.get(row.recipient)!
      await record(row, delivery)
      tally[delivery.status] += 1
    }
    return tally
  }

  // -------------------------------------------------------- automatic messages

  /**
   * Visitors set these off by using the form, so they are limited to Ghanaian numbers and to one
   * of each kind per number every ten minutes. Otherwise the form could be used to run up a bill.
   */
  async function automaticSms(phone: string, text: string, message: Message): Promise<boolean> {
    if (!isGhanaian(phone)) return false
    const recent = await store.count('communication_logs', {
      where: { channel: 'sms', recipient: phone, event: message.event },
      since: new Date(Date.now() - SMS_COOLDOWN_MS).toISOString(),
    })
    if (recent > 0) return false
    return (await deliverSms([phone], text, message)).sent > 0
  }

  /** Automatic messages run after the visitor has had an answer, so a problem is logged, not thrown. */
  const quietly =
    <T extends unknown[]>(work: (...args: T) => Promise<unknown>) =>
    async (...args: T): Promise<void> => {
      try {
        await work(...args)
      } catch (error) {
        console.error('Automatic message failed:', error)
      }
    }

  async function subscriberFor(address: string): Promise<Subscriber | undefined> {
    return (await store.list('subscribers', { where: { email: address }, limit: 1 })).rows[0]
  }

  async function emailSubscribers(item: ContentItem, brand: templates.Brand, url: string) {
    const subscribers = await listAll(store, 'subscribers', {
      where: { status: 'subscribed' },
      order: [{ column: 'created_at', ascending: true }, { column: 'id', ascending: true }],
    })
    await inTurn(subscribers.map((row) => row.email), async (address) => {
      // Looked up again because someone may unsubscribe while a long list is being worked through.
      const subscriber = await subscriberFor(address)
      if (subscriber?.status !== 'subscribed') return { status: 'skipped' }
      const link = templates.unsubscribeUrl(subscriber.unsubscribe_token)
      return deliverEmail(address, templates.announcement(brand, item, url, link), { event: 'content.announcement', key: `published:${item.id}` }, link)
    })
  }

  /** Works through a list one by one, and stops trying once the provider has clearly gone away. */
  async function inTurn(recipients: string[], send: (recipient: string) => Promise<{ status: Outcome; uncertain?: boolean }>): Promise<Tally> {
    const tally = emptyTally()
    let unclear = 0
    for (const recipient of recipients) {
      if (unclear >= GIVE_UP_AFTER) {
        tally.failed += 1
        continue
      }
      const { status, uncertain } = await send(recipient)
      tally[status] += 1
      if (status !== 'skipped') unclear = uncertain ? unclear + 1 : 0
    }
    if (unclear >= GIVE_UP_AFTER) console.error('The email service is not answering, so the rest of this list was not attempted.')
    return tally
  }

  return {
    confirmSubmission: quietly(async (submission: Submission) => {
      const { brand, notifications } = await readAdminSettings(store)
      const key = `submission:${submission.id}`

      const confirm = async () => {
        const event = 'submission.confirmation'
        let email_sent = false
        let sms_sent = false
        if (notifications.confirm_submission_email) {
          const content = templates.submissionConfirmation(brand, submission)
          email_sent = (await deliverEmail(submission.email, content, { event, key })).status === 'sent'
        }
        if (notifications.confirm_submission_sms && submission.sms_consent && submission.phone) {
          const text = templates.submissionConfirmationSms(brand, submission)
          sms_sent = await automaticSms(submission.phone, text, { subject: 'Message received', event, key })
        }
        if (email_sent || sms_sent) await store.update('submissions', { id: submission.id }, { email_sent, sms_sent })
      }

      const alert = async () => {
        const event = 'submission.alert'
        if (notifications.alert_submission_email) {
          const content = templates.submissionAlert(brand, submission)
          for (const address of notifications.admin_emails) await deliverEmail(address, content, { event, key: `alert:${submission.id}` })
        }
        if (notifications.alert_submission_sms) {
          const text = templates.submissionAlertSms(brand, submission)
          for (const phone of notifications.admin_phones) {
            await automaticSms(phone, text, { subject: 'New message alert', event, key: `alert:${submission.id}` })
          }
        }
      }

      await Promise.all([confirm(), alert()])
    }),

    /** Safe to call more than once for the same item: each person hears about it once. */
    contentPublished: quietly(async (item: ContentItem) => {
      const { brand, notifications } = await readAdminSettings(store)
      const url = templates.siteUrl(pathOf(item))
      const event = 'content.published'
      const key = `publish-alert:${item.id}`
      if (notifications.alert_publish_email) {
        for (const address of notifications.admin_emails) await deliverEmail(address, templates.publishAlert(brand, item, url), { event, key })
      }
      if (notifications.alert_publish_sms) {
        for (const phone of notifications.admin_phones) {
          await automaticSms(phone, templates.publishAlertSms(brand, item, url), { subject: 'Published alert', event, key })
        }
      }
      // Pages and single pictures are not news, and sample entries should not reach real people.
      const isNews = (item.type === 'story' || item.type === 'initiative') && !item.is_sample
      if (notifications.email_subscribers_on_publish && isNews) await emailSubscribers(item, brand, url)
    }),

    welcomeSubscriber: quietly(async (subscriber: Subscriber) => {
      const { brand, notifications } = await readAdminSettings(store)
      if (!notifications.welcome_subscriber_email) return
      const link = templates.unsubscribeUrl(subscriber.unsubscribe_token)
      // The date is part of the key, so somebody who leaves and comes back is welcomed again.
      const key = `welcome:${subscriber.id}:${Date.parse(subscriber.consented_at)}`
      await deliverEmail(subscriber.email, templates.subscriberWelcome(brand, link), { event: 'subscriber.welcome', key }, link)
    }),

    sendPasswordReset: quietly(async (address: string, token: string, key: string) => {
      const { brand } = await readAdminSettings(store)
      const url = templates.siteUrl(`/admin/reset?token=${encodeURIComponent(token)}`)
      await deliverEmail(address, templates.passwordReset(brand, url), { event: 'account.reset', key: `reset:${key}` })
    }),

    // ------------------------------------------------------ messages from staff

    /** Leaves out people who unsubscribed, except when replying to one person who wrote to us. */
    async emailMany({ recipients, subject, message, key, actor }: Broadcast & { subject: string }): Promise<Tally> {
      const { brand } = await readAdminSettings(store)
      const isReply = async (address: string) =>
        recipients.length === 1 && (await store.count('submissions', { where: { email: address } })) > 0
      return inTurn(recipients, async (address) => {
        const subscriber = await subscriberFor(address)
        if (subscriber?.status === 'unsubscribed' && !(await isReply(address))) return { status: 'skipped' }
        const link = subscriber?.status === 'subscribed' ? templates.unsubscribeUrl(subscriber.unsubscribe_token) : undefined
        return deliverEmail(address, templates.staffMessage(brand, subject, message, link), { event: 'manual', key, actor }, link)
      })
    },

    /** Leaves out people whose latest message did not agree to texts, even for a single reply. */
    async smsMany({ recipients, message, key, actor }: Broadcast): Promise<Tally> {
      const allowed: string[] = []
      for (const phone of recipients) {
        const { rows } = await store.list('submissions', {
          where: { phone },
          order: [{ column: 'created_at', ascending: false }],
          limit: 1,
        })
        if (!rows[0] || rows[0].sms_consent) allowed.push(phone)
      }
      const subject = recipients.length > 1 ? 'Text to several people' : 'Text to one person'
      const tally = await deliverSms(allowed, message, { subject, event: 'manual', key, actor })
      return { ...tally, skipped: tally.skipped + recipients.length - allowed.length }
    },
  }
}

export type Comms = ReturnType<typeof createComms>
