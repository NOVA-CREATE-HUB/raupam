import { fill } from '../../../../backend/src/shared/fill'
import { PATHWAYS } from '../../../../backend/src/shared/kinds'
import { type MessageKey, MESSAGE_GROUPS } from '../../../../backend/src/shared/words'
import { useSettings } from '../../lib/settings'

export type MessageGroup = keyof typeof MESSAGE_GROUPS

/** Stand-ins for what is only known when a message goes out. */
export function useExamples(): Record<string, string> {
  const { brand, join } = useSettings().settings
  return { name: 'Ama', site: brand.name, category: join.pathways[PATHWAYS[0]].label, title: 'A title', url: `${location.origin}/publications/a-title` }
}

interface Email {
  subject: string
  heading: string
  body: string
  button?: string
  note?: string
  /** Emails to subscribers end with a way out. */
  leave?: true
}

const SUMMARY = 'The summary of the item goes here.'

/** Put together as in backend/src/services/templates.ts. */
const EMAILS: Record<MessageGroup, (say: (key: MessageKey) => string, examples: Record<string, string>) => Email> = {
  confirm: (say) => ({ subject: say('confirm.subject'), heading: say('confirm.heading'), body: say('confirm.body'), button: say('confirm.button'), note: say('confirm.note') }),
  welcome: (say) => ({ subject: say('welcome.subject'), heading: say('welcome.heading'), body: say('welcome.body'), note: say('welcome.note'), leave: true }),
  announce: (say, { title = '' }) => ({ subject: title, heading: title, body: say('announce.body'), button: say('announce.button'), leave: true }),
  alert: (say, { name }) => ({ subject: say('alert.subject'), heading: say('alert.subject'), body: `${name} Mensah\nama@example.com\nNo phone number\n\nWhat the person wrote goes here.`, button: say('alert.button') }),
  published: (say, { title = '' }) => ({ subject: say('published.subject'), heading: title, body: `${say('published.body')}\n\n${SUMMARY}`, button: say('published.button') }),
  reset: (say) => ({ subject: say('reset.subject'), heading: say('reset.heading'), body: say('reset.body'), button: say('reset.button'), note: say('reset.note') }),
}

const TEXTS: Partial<Record<MessageGroup, MessageKey>> = { confirm: 'confirm.sms', alert: 'alert.sms', published: 'published.sms' }

/** What arrives, with example values in place of the names in braces. */
export function MessageSample({ group, messages }: { group: MessageGroup; messages: Record<MessageKey, string> }) {
  const { brand } = useSettings().settings
  const examples = useExamples()
  const say = (key: MessageKey) => fill(messages[key], examples)
  const email = EMAILS[group](say, examples)
  const sms = TEXTS[group]
  return (
    <div className="flex flex-col gap-6">
      <figure>
        <figcaption className="mb-2 text-sm text-muted">The email, with example details</figcaption>
        <div className="overflow-hidden rounded-md border bg-bg text-sm wrap-anywhere">
          <p className="border-b px-4 py-3">
            <span className="text-muted">Subject: </span>
            <span className="font-semibold">{email.subject}</span>
          </p>
          <div className="m-3 bg-surface">
            <p className="border-b border-gold px-4 py-3 font-display text-xl leading-none font-semibold">{brand.name}</p>
            <div className="flex flex-col gap-3 px-4 py-5">
              <p className="font-display text-2xl leading-tight font-semibold">{email.heading}</p>
              {email.body.split(/\n{2,}/).map((paragraph, i) => (
                <p key={i} className="whitespace-pre-wrap">
                  {paragraph}
                </p>
              ))}
              {email.button && <p className="mt-1 self-start bg-button px-4 py-2.5 text-sm font-semibold text-on-button">{email.button}</p>}
              {email.note && <p className="mt-1 text-xs whitespace-pre-wrap text-muted">{email.note}</p>}
            </div>
            <p className="border-t px-4 py-3 text-xs text-muted">
              {[brand.full_name, brand.strapline].filter(Boolean).join(', ')}
              {email.leave && (
                <>
                  <br />
                  {messages['welcome.leave']} <span className="text-ink underline">{messages['welcome.leave_link']}</span>
                </>
              )}
            </p>
          </div>
        </div>
      </figure>
      {sms && (
        <figure>
          <figcaption className="mb-2 text-sm text-muted">The SMS</figcaption>
          <p className="max-w-[20rem] rounded-lg rounded-bl-none bg-neutral-fill px-4 py-3 text-sm wrap-anywhere whitespace-pre-wrap text-neutral">{say(sms)}</p>
        </figure>
      )}
    </div>
  )
}
