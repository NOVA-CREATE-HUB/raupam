import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '../../components/ui/Button'
import { Input, Textarea } from '../../components/ui/Field'
import type { Tally } from '../../lib/types'
import { Notice } from '../library/Notice'
import { showServerErrors } from '../settings/formErrors'
import { useUnsavedGuard } from '../content/editor/useUnsavedGuard'
import { ConfirmDialog, Panel } from '../ui'
import { plural } from './data'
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

export function Broadcast({ onSeeLog }: { onSeeLog: () => void }) {
  const [source, setSource] = useState<Source>('subscribers')
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const [q, setQ] = useState('')
  const [category, setCategory] = useState('')
  const [noRecipients, setNoRecipients] = useState(false)
  const [confirming, setConfirming] = useState<Draft>()
  const [problem, setProblem] = useState('')
  const [result, setResult] = useState<{ tally: Tally; channel: Channel }>()
  const { send, progress } = useSender()
  const guard = useUnsavedGuard(Boolean(progress))

  const form = useForm<Draft>({ resolver: zodResolver(outgoingSchema), defaultValues: { channel: 'email', subject: '', message: '' } })
  const { register, watch, setValue, formState } = form
  const { errors } = formState
  const { channel, subject, message } = watch()
  const people = useRecipients(channel, source)
  const count = selected.size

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

  const deliver = async () => {
    setProblem('')
    setResult(undefined)
    try {
      const tally = await send({ ...confirming!, recipients: [...selected] })
      setResult({ tally, channel: confirming!.channel })
      if (tally.failed === 0 && delivered(tally)) {
        form.reset({ channel: confirming!.channel, subject: '', message: '' })
        startOver()
      }
    } catch (error) {
      setProblem(showServerErrors(error, form))
    } finally {
      setConfirming(undefined)
    }
  }

  const noun = (total: number) => (channel === 'email' ? plural(total, 'person', 'people') : plural(total, 'phone number'))

  return (
    <form onSubmit={review} noValidate className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="flex min-w-0 flex-col gap-5">
        {result && <Result {...result} onSeeLog={onSeeLog} />}
        {problem && <Notice kind="error">{problem} Your message is still here. If you send it again, nobody who already received it will get it twice.</Notice>}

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
            <Button type="submit" className="w-full">
              {count ? `Review and send to ${noun(count)}` : 'Review and send'}
            </Button>
            {count > BATCH && <p className="mt-3 text-sm text-muted">Up to {BATCH} go out at a time, so this will be sent in {Math.ceil(count / BATCH)} groups, one after the other.</p>}
          </div>
        </Panel>
      </div>

      <ConfirmDialog
        open={Boolean(confirming)}
        title={channel === 'email' ? 'Send this email?' : 'Send this SMS?'}
        confirmLabel={`Send ${channel === 'email' ? 'email' : 'SMS'} to ${count}`}
        onConfirm={deliver}
        onClose={() => !progress && setConfirming(undefined)}
      >
        <p>
          This sends {channel === 'email' ? 'an email' : 'an SMS'} to <strong>{noun(count)}</strong>. It cannot be called back.
        </p>
        {channel === 'email' && <p className="mt-3">Subject: “{confirming?.subject}”</p>}
        {expectedTime(channel, count) && !progress && <p className="mt-3">Emails go out one after the other, so this takes {expectedTime(channel, count)}.</p>}
        {progress && (
          <p role="status" className="mt-4 rounded-md bg-neutral-fill p-4 font-medium text-neutral">
            Sending{progress.batches > 1 ? ` group ${progress.batch} of ${progress.batches}` : ''}. Keep this page open
            {expectedTime(channel, count) ? `: it takes ${expectedTime(channel, count)} in all.` : ' until it finishes.'}
          </p>
        )}
      </ConfirmDialog>
      <ConfirmDialog open={guard.pending && Boolean(progress)} title="Leave while it is sending?" confirmLabel="Leave this page" onConfirm={guard.leave} onClose={guard.stay}>
        <p>The message is still going out. If you leave, any later groups are not sent and you will not see the result here. The delivery log shows who received it.</p>
      </ConfirmDialog>
    </form>
  )
}

function Result({ tally, channel, onSeeLog }: { tally: Tally; channel: Channel; onSeeLog: () => void }) {
  const total = Object.values(tally).reduce((sum, value) => sum + value, 0)
  return (
    <Notice kind={tally.failed ? 'error' : delivered(tally) ? 'success' : 'info'}>
      <p className="font-semibold">
        {tally.skipped === total ? `Nothing was sent. ${total === 1 ? 'The one recipient was' : `All ${total} recipients were`} skipped.` : `${channel === 'email' ? 'Email' : 'SMS'} finished for ${plural(total, 'recipient')}.`}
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
