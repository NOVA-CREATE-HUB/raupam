import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '../../components/ui/Button'
import { Input, Textarea } from '../../components/ui/Field'
import type { Tally } from '../../lib/types'
import { Notice } from '../library/Notice'
import { showServerErrors } from '../settings/formErrors'
import { useUnsavedGuard } from '../content/editor/useUnsavedGuard'
import { plural } from '../content/shared'
import { ConfirmDialog, Panel } from '../ui'
import { MessagePreview } from './MessagePreview'
import { outgoingSchema, type Draft } from './outgoing'
import { RecipientChooser } from './RecipientChooser'
import { SmsCount } from './SmsCount'
import { Tabs } from './Tabs'
import { useRecipients, type Source } from './useRecipients'
import { BATCH, delivered, expectedTime, SIMULATED, useSender, type Channel } from './useSender'

const RESULTS: [keyof Tally, string][] = [
  ['sent', 'Sent'],
  ['simulated', 'Simulated'],
  ['failed', 'Failed'],
  ['skipped', 'Skipped'],
]

interface BroadcastProps {
  onSeeLog: () => void
  onSending: (sending: boolean) => void
}

export function Broadcast({ onSeeLog, onSending }: BroadcastProps) {
  const [source, setSource] = useState<Source>('subscribers')
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const [q, setQ] = useState('')
  const [category, setCategory] = useState('')
  const [noRecipients, setNoRecipients] = useState(false)
  const [confirming, setConfirming] = useState<Draft>()
  const [problem, setProblem] = useState('')
  const [result, setResult] = useState<{ tally: Tally; channel: Channel }>()
  const { send, progress } = useSender()
  const sending = Boolean(progress)
  const outcome = useRef<HTMLDivElement>(null)

  useEffect(() => onSending(sending), [sending, onSending])
  // The button is at the foot of the page and the outcome at the top, so take people to it.
  useEffect(() => {
    if (!result && !problem) return
    outcome.current?.focus({ preventScroll: true })
    outcome.current?.scrollIntoView({ block: 'center' })
  }, [result, problem])

  const form = useForm<Draft>({ resolver: zodResolver(outgoingSchema), defaultValues: { channel: 'email', subject: '', message: '' } })
  const { register, watch, setValue, formState } = form
  const { errors } = formState
  const { channel, subject, message } = watch()
  const people = useRecipients(channel, source)
  const count = selected.size
  const written = Boolean(subject.trim() || message.trim())
  // The delivery log is part of this page, and what is written stays while it is open.
  const guard = useUnsavedGuard(sending || written, { sameQuery: false })

  const startOver = () => {
    setSelected(new Set())
    setQ('')
    setCategory('')
    setNoRecipients(false)
  }

  const changeChannel = (next: Channel) => {
    setValue('channel', next)
    form.clearErrors()
    // Subscribers only give an email address.
    if (next === 'sms') setSource('people')
    startOver()
  }

  const review = form.handleSubmit(
    (draft) => {
      setNoRecipients(count === 0)
      if (count > 0) setConfirming(draft)
    },
    () => setNoRecipients(count === 0),
  )

  const deliver = async (draft: Draft) => {
    setConfirming(undefined)
    setProblem('')
    setResult(undefined)
    try {
      const tally = await send({ ...draft, recipients: [...selected], broadcast: true })
      setResult({ tally, channel: draft.channel })
      if (tally.failed === 0 && delivered(tally)) {
        form.reset({ channel: draft.channel, subject: '', message: '' })
        startOver()
      }
    } catch (error) {
      setProblem(showServerErrors(error, form))
    }
  }

  const time = expectedTime(channel, count)
  const noun = (total: number) => (channel === 'email' ? plural(total, 'person', 'people') : plural(total, 'phone number'))

  return (
    <form onSubmit={review} noValidate className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className={`flex min-w-0 flex-col gap-5 transition-opacity ${sending ? 'opacity-50' : ''}`} inert={sending}>
        {(result || problem) && (
          <div ref={outcome} tabIndex={-1} className="outline-none">
            {result && <Result {...result} onSeeLog={onSeeLog} />}
            {problem && <Notice kind="error">{problem} Your message is still here. If you send it again, nobody who already received it will get it twice.</Notice>}
          </div>
        )}

        <Panel>
          <h2 className="text-2xl">Who it goes to</h2>
          <div className="mt-4 mb-5 flex flex-col gap-1">
            <Tabs
              label="Send by"
              value={channel}
              options={[
                { value: 'email', label: 'Email' },
                { value: 'sms', label: 'SMS' },
              ]}
              onChange={changeChannel}
            />
            {channel === 'email' ? (
              <fieldset className="mt-3 flex flex-wrap gap-x-8 gap-y-1">
                <legend className="sr-only">Send to</legend>
                {(
                  [
                    ['subscribers', 'Subscribers'],
                    ['people', 'People who wrote to you'],
                  ] as const
                ).map(([value, label]) => (
                  <label key={value} className="flex min-h-11 items-center gap-3 text-sm">
                    <input
                      type="radio"
                      name="source"
                      checked={source === value}
                      onChange={() => {
                        setSource(value)
                        startOver()
                      }}
                      className="size-5 accent-(--button)"
                    />
                    {label}
                  </label>
                ))}
              </fieldset>
            ) : (
              <p className="mt-3 text-sm text-muted">Texts go only to people who wrote to you, gave a phone number and agreed to be texted.</p>
            )}
          </div>
          <RecipientChooser
            channel={channel}
            people={people}
            selected={selected}
            onSelect={(next) => {
              setSelected(next)
              if (next.size) setNoRecipients(false)
            }}
            q={q}
            onSearch={setQ}
            category={category}
            onCategory={setCategory}
            withCategories={source === 'people'}
          />
          {noRecipients && (
            <p role="alert" className="mt-4 border-l border-accent pl-3 text-sm font-medium">
              Choose at least one person.
            </p>
          )}
        </Panel>

        <Panel>
          <h2 className="mb-5 text-2xl">What it says</h2>
          <div className="flex flex-col gap-5">
            {channel === 'email' && <Input label="Subject" {...register('subject')} error={errors.subject?.message} />}
            <Textarea
              label="Message"
              rows={channel === 'email' ? 10 : 5}
              hint={channel === 'sms' ? <SmsCount message={message} /> : 'Leave an empty line between paragraphs.'}
              {...register('message')}
              error={errors.message?.message}
            />
          </div>
        </Panel>
      </div>

      <div className="flex min-w-0 flex-col gap-5 xl:sticky xl:top-20">
        <Panel>
          <h2 className="mb-4 text-2xl">Preview</h2>
          <MessagePreview channel={channel} subject={subject} message={message} />
          <div className="mt-6">
            <Button type="submit" className="w-full" busy={sending}>
              {sending ? 'Sending' : count ? `Review and send to ${noun(count)}` : 'Review and send'}
            </Button>
            {progress && (
              <div className="mt-4">
                <Notice>
                  <strong>Keep this page open.</strong> Sending{progress.batches > 1 ? ` group ${progress.batch} of ${progress.batches}` : ''} to {noun(count)}
                  {time ? ` takes ${time}.` : '.'}
                </Notice>
              </div>
            )}
            {count > BATCH && !sending && <p className="mt-3 text-sm text-muted">Up to {BATCH} go out at a time, so this will be sent in {Math.ceil(count / BATCH)} groups, one after the other.</p>}
          </div>
        </Panel>
      </div>

      <ConfirmDialog
        open={Boolean(confirming)}
        title={channel === 'email' ? 'Send this email?' : 'Send this SMS?'}
        confirmLabel={`Send ${channel === 'email' ? 'email' : 'SMS'} to ${count}`}
        onConfirm={() => void deliver(confirming!)}
        onClose={() => setConfirming(undefined)}
      >
        <p>
          This sends {channel === 'email' ? 'an email' : 'an SMS'} to <strong>{noun(count)}</strong>. It cannot be called back.
        </p>
        {channel === 'email' && <p className="mt-3">Subject: “{confirming?.subject}”</p>}
        {time && <p className="mt-3">Emails go out one after the other, so this takes {time}. Keep the page open until it finishes.</p>}
      </ConfirmDialog>
      <ConfirmDialog open={guard.pending && sending} title="Leave while it is sending?" confirmLabel="Leave this page" onConfirm={guard.leave} onClose={guard.stay}>
        <p>The message is still going out. If you leave, any later groups are not sent and you will not see the result here. The delivery log shows who received it.</p>
      </ConfirmDialog>
      <ConfirmDialog open={guard.pending && !sending} title="Leave without sending?" confirmLabel="Leave and lose the message" onConfirm={guard.leave} onClose={guard.stay}>
        <p>What you wrote has not been sent. It is not kept anywhere, so it will be lost.</p>
      </ConfirmDialog>
    </form>
  )
}

function Result({ tally, channel, onSeeLog }: { tally: Tally; channel: Channel; onSeeLog: () => void }) {
  const total = Object.values(tally).reduce((sum, value) => sum + value, 0)
  return (
    <Notice kind={tally.failed ? 'error' : delivered(tally) ? 'success' : 'info'}>
      <p className="font-semibold">
        {headline(tally, channel, total)}
      </p>
      <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
        {RESULTS.filter(([key]) => tally[key] > 0).map(([key, label]) => (
          <div key={key} className="flex gap-1.5">
            <dt>{label}:</dt>
            <dd className="font-semibold">{tally[key]}</dd>
          </div>
        ))}
      </dl>
      {tally.simulated > 0 && <p className="mt-2">{SIMULATED}</p>}
      {tally.skipped > 0 && <p className="mt-2">Skipped people had this message already, have unsubscribed, or did not agree to texts.</p>}
      {tally.failed > 0 && (
        <p className="mt-2">
          {channel === 'email'
            ? 'Your message is still below. Sending it again goes only to the people it did not reach.'
            : 'Your message is still below. Where the log says a result is unclear, the text may have arrived and will not be sent again: check there first, then write a new message.'}
        </p>
      )}
      <button type="button" onClick={onSeeLog} className="mt-1 min-h-11 font-semibold underline underline-offset-4">
        See the delivery log
      </button>
    </Notice>
  )
}

function headline(tally: Tally, channel: Channel, total: number) {
  const kind = channel === 'email' ? 'email' : 'SMS'
  if (tally.skipped === total) return `Nothing was sent. ${total === 1 ? 'The one recipient was' : `All ${total} recipients were`} skipped.`
  if (tally.simulated > 0 && tally.sent === 0) return `This was a trial run. No ${kind} left the server.`
  return `The ${kind} is finished for ${plural(total, 'recipient')}.`
}
