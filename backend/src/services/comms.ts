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
import { aboutSubscribers } from './subscribers.js'
import type { SendSms } from './sms.js'
import * as templates from './templates.js'

const COOLDOWN_MS = 10 * 60 * 1000
/** Resend remembers a key for 24 hours. Past that, repeating an unclear send could deliver twice. */
export const EMAIL_KEY_LIFE_MS = 23 * 60 * 60 * 1000
/** After this many failures in a row the provider is the problem, not the people, so the rest are not attempted. */
const GIVE_UP_AFTER = 3
const ANNOUNCEMENT = 'content.announcement'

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

type EmailResult = { status: Outcome; refused?: boolean }

interface Broadcast {
  recipients: string[]
  message: string
  key: string
  /** Not a reply, even when it goes to one person. */
  broadcast?: boolean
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

  const record = ({ id }: CommunicationLog, { status, response, uncertain, refused }: Delivery) =>
    store.update('communication_logs', { id }, {
      status, provider_response: { ...response, ...(uncertain && { uncertain }), ...(refused && { refused }) },
    })

  async function deliverEmail(
    to: string,
    content: templates.RenderedEmail,
    message: Omit<Message, 'subject'>,
    unsubscribe?: string,
  ): Promise<EmailResult> {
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
   * Visitors choose who gets these, so each person gets at most one of a kind every ten minutes.
   * Otherwise the form could be used to flood somebody or to run up a bill. Returns the key to send
   * with, or null when it is too soon. The key names the ten minutes, so of several requests that
   * arrive together, and all find nothing recent, only one can claim it.
   */
  async function cooldownKey(channel: Channel, recipient: string, event: string): Promise<string | null> {
    const recent = await store.count('communication_logs', {
      where: { channel, recipient, event },
      since: new Date(Date.now() - COOLDOWN_MS).toISOString(),
    })
    return recent > 0 ? null : `${event}:${Math.floor(Date.now() / COOLDOWN_MS)}`
  }

  /** Limited to Ghanaian numbers, because texts abroad cost far more. */
  async function automaticSms(phone: string, text: string, message: Omit<Message, 'key'>): Promise<boolean> {
    if (!isGhanaian(phone)) return false
    const key = await cooldownKey('sms', phone, message.event)
    return key !== null && (await deliverSms([phone], text, { ...message, key })).sent > 0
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

  /** Somebody who told a join form they are under 18. They get replies, never marketing. */
  async function isMinor(where: { email: string } | { phone: string }): Promise<boolean> {
    return (await store.count('submissions', { where, details: { under_18: 'true' } })) > 0
  }

  async function subscriberFor(address: string): Promise<Subscriber | undefined> {
    return (await store.list('subscribers', { where: { email: address }, limit: 1 })).rows[0]
  }

  const announcementKey = (item: ContentItem) => `published:${item.id}`

  /** Pages and single pictures are not news, and sample entries should not reach real people. */
  const isNews = ({ type, is_sample }: ContentItem) => (type === 'story' || type === 'initiative') && !is_sample

  async function emailSubscribers(item: ContentItem, voice: templates.Voice, isWaiting = (_: Subscriber) => true) {
    const url = templates.siteUrl(pathOf(item))
    const subscribers = await listAll(store, 'subscribers', {
      where: { status: 'subscribed' },
      order: [{ column: 'created_at', ascending: true }, { column: 'id', ascending: true }],
    })
    await inTurn(subscribers.filter(isWaiting).map((row) => row.email), async (address) => {
      // Looked up again because someone may unsubscribe while a long list is being worked through.
      const subscriber = await subscriberFor(address)
      if (subscriber?.status !== 'subscribed' || (await isMinor({ email: address }))) return { status: 'skipped' }
      const link = templates.unsubscribeUrl(subscriber.unsubscribe_token)
      return deliverEmail(address, templates.announcement(voice, item, url, link), { event: ANNOUNCEMENT, key: announcementKey(item) }, link)
    })
  }

  /** Works through a list one by one, and stops trying once the provider has clearly gone away. */
  async function inTurn(recipients: string[], send: (recipient: string) => Promise<EmailResult>): Promise<Tally> {
    const tally = emptyTally()
    let failures = 0
    for (const recipient of recipients) {
      if (failures >= GIVE_UP_AFTER) {
        tally.failed += 1
        continue
      }
      const { status, refused } = await send(recipient)
      tally[status] += 1
      if (status !== 'skipped') failures = status === 'failed' && !refused ? failures + 1 : 0
    }
    if (failures >= GIVE_UP_AFTER) console.error('The email service is not working, so the rest of this list was not attempted.')
    return tally
  }

  return {
    confirmSubmission: quietly(async (submission: Submission) => {
      const voice = await readAdminSettings(store)
      const { notifications } = voice

      const confirm = async () => {
        const event = 'submission.confirmation'
        let email_sent = false
        let sms_sent = false
        if (notifications.confirm_submission_email) {
          const content = templates.submissionConfirmation(voice, submission)
          const key = await cooldownKey('email', submission.email, event)
          if (key) email_sent = (await deliverEmail(submission.email, content, { event, key })).status === 'sent'
        }
        if (notifications.confirm_submission_sms && submission.sms_consent && submission.phone) {
          const text = templates.submissionConfirmationSms(voice, submission)
          sms_sent = await automaticSms(submission.phone, text, { subject: 'Message received', event })
        }
        if (email_sent || sms_sent) await store.update('submissions', { id: submission.id }, { email_sent, sms_sent })
      }

      const alert = async () => {
        const event = 'submission.alert'
        if (notifications.alert_submission_email) {
          const content = templates.submissionAlert(voice, submission)
          for (const address of notifications.admin_emails) await deliverEmail(address, content, { event, key: `alert:${submission.id}` })
        }
        if (notifications.alert_submission_sms) {
          const text = templates.submissionAlertSms(voice, submission)
          for (const phone of notifications.admin_phones) {
            await automaticSms(phone, text, { subject: 'New message alert', event })
          }
        }
      }

      await Promise.all([confirm(), alert()])
    }),

    /** Safe to call more than once for the same item: nobody gets the same email twice. */
    contentPublished: quietly(async (item: ContentItem) => {
      const voice = await readAdminSettings(store)
      const { notifications } = voice

      const alert = async () => {
        const url = templates.siteUrl(pathOf(item))
        const event = 'content.published'
        if (notifications.alert_publish_email) {
          const content = templates.publishAlert(voice, item, url)
          for (const address of notifications.admin_emails) await deliverEmail(address, content, { event, key: `publish-alert:${item.id}` })
        }
        if (notifications.alert_publish_sms) {
          const text = templates.publishAlertSms(voice, item, url)
          for (const phone of notifications.admin_phones) await automaticSms(phone, text, { subject: 'Published alert', event })
        }
      }

      const announce = async () => {
        if (notifications.email_subscribers_on_publish && isNews(item)) await emailSubscribers(item, voice)
      }

      // Together, so that slow alerts cannot keep an announcement from starting. See resumeAnnouncement.
      await Promise.all([alert(), announce()])
    }),

    /**
     * Carries on with an announcement that an outage or a restart cut short. One that never started
     * is left alone: the switch was off at the time, and turning it on should not send old news.
     * For the same reason it leaves out people who signed up after the item was published.
     */
    resumeAnnouncement: quietly(async (item: ContentItem) => {
      const voice = await readAdminSettings(store)
      if (!voice.notifications.email_subscribers_on_publish || !isNews(item)) return
      const logs = await listAll(store, 'communication_logs', {
        where: { event: ANNOUNCEMENT },
        search: { columns: ['idempotency_key'], text: `${announcementKey(item)}:` },
        order: [{ column: 'created_at', ascending: true }, { column: 'id', ascending: true }],
      })
      if (logs.length === 0) return
      const settled = new Set(logs.filter((row) => !mayRetry(row) || row.provider_response.refused).map((row) => row.recipient))
      const publishedAt = Date.parse(item.published_at!)
      await emailSubscribers(item, voice, ({ email, consented_at }) => !settled.has(email) && Date.parse(consented_at) <= publishedAt)
    }),

    /** A welcome for the new subscriber, and a note to staff with what they told us. */
    welcomeSubscriber: quietly(async (subscriber: Subscriber) => {
      const voice = await readAdminSettings(store)
      const { notifications } = voice
      // Somebody who leaves and comes back is welcomed again, but once a day at most: anyone can type their address.
      const day = new Date(Date.now()).toISOString().slice(0, 10)
      const welcome = async () => {
        if (!notifications.welcome_subscriber_email) return
        const link = templates.unsubscribeUrl(subscriber.unsubscribe_token)
        await deliverEmail(subscriber.email, templates.subscriberWelcome(voice, link), { event: 'subscriber.welcome', key: `welcome:${day}` }, link)
      }
      const alert = async () => {
        if (!notifications.alert_subscriber_email || notifications.admin_emails.length === 0) return
        const about = (await aboutSubscribers(store, [subscriber.email])).get(subscriber.email)
        const content = templates.subscriberAlert(voice, subscriber, about)
        for (const address of notifications.admin_emails) await deliverEmail(address, content, { event: 'subscriber.alert', key: `subscriber-alert:${subscriber.id}:${day}` })
      }
      await Promise.all([welcome(), alert()])
    }),

    sendPasswordReset: quietly(async (address: string, token: string, key: string) => {
      const voice = await readAdminSettings(store)
      const url = templates.siteUrl(`/admin/reset?token=${encodeURIComponent(token)}`)
      await deliverEmail(address, templates.passwordReset(voice, url), { event: 'account.reset', key: `reset:${key}` })
    }),

    // ------------------------------------------------------ messages from staff

    /** Leaves out people who unsubscribed, except when replying to one person who wrote to us. */
    async emailMany({ recipients, subject, message, key, broadcast, actor }: Broadcast & { subject: string }): Promise<Tally> {
      const voice = await readAdminSettings(store)
      const toMany = broadcast || recipients.length > 1
      const isReply = async (address: string) =>
        !toMany && (await store.count('submissions', { where: { email: address } })) > 0
      return inTurn(recipients, async (address) => {
        const subscriber = await subscriberFor(address)
        if (subscriber?.status === 'unsubscribed' && !(await isReply(address))) return { status: 'skipped' }
        // A message to many people is never sent to somebody under 18. A reply to one person is.
        if (toMany && (await isMinor({ email: address }))) return { status: 'skipped' }
        const link = subscriber?.status === 'subscribed' ? templates.unsubscribeUrl(subscriber.unsubscribe_token) : undefined
        return deliverEmail(address, templates.staffMessage(voice, subject, message, link), { event: 'manual', key, actor }, link)
      })
    },

    /** Leaves out people whose latest message did not agree to texts, even for a single reply. */
    async smsMany({ recipients, message, key, broadcast, actor }: Broadcast): Promise<Tally> {
      const allowed: string[] = []
      for (const phone of recipients) {
        const { rows } = await store.list('submissions', {
          where: { phone },
          order: [{ column: 'created_at', ascending: false }],
          limit: 1,
        })
        const minor = (broadcast || recipients.length > 1) && (await isMinor({ phone }))
        if ((!rows[0] || rows[0].sms_consent) && !minor) allowed.push(phone)
      }
      const subject = recipients.length > 1 ? 'Text to several people' : 'Text to one person'
      const tally = await deliverSms(allowed, message, { subject, event: 'manual', key, actor })
      return { ...tally, skipped: tally.skipped + recipients.length - allowed.length }
    },
  }
}

export type Comms = ReturnType<typeof createComms>
