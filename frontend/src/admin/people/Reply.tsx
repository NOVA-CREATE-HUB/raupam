import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState, type RefObject } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '../../components/ui/Button'
import { Input, Textarea } from '../../components/ui/Field'
import { useSettings } from '../../lib/settings'
import type { Submission, Tally } from '../../lib/types'
import { Notice } from '../library/Notice'
import { showServerErrors } from '../settings/formErrors'
import { StatusBadge } from '../ui'
import { outgoingSchema, type Draft } from './outgoing'
import { SmsCount } from './SmsCount'
import { Tabs } from './Tabs'
import { SIMULATED, useSender, type Channel } from './useSender'

const OUTCOMES: Record<keyof Tally, string> = {
  sent: 'The provider accepted your reply.',
  simulated: SIMULATED,
  failed: 'It did not go out. The reason is in the delivery log.',
  skipped: 'Nothing was sent this time. This exact reply went out earlier, or they have asked not to be contacted this way. The delivery log shows which.',
}
/** The server never repeats a text whose result is unclear, because it may have arrived. */
const TRY_AGAIN: Record<Channel, string> = {
  email: 'Your reply is still here, so you can try again.',
  sms: 'If the log says the result is unclear, the text may have arrived: check first, then write a new one instead of sending this again.',
}

interface ReplyProps {
  message: Submission
  /** Half-written replies, kept while staff look at other messages and screens. */
  drafts: RefObject<Map<string, Draft>>
  onReplied: () => void
}

export function Reply({ message: { id, email, phone, sms_consent }, drafts, onReplied }: ReplyProps) {
  const { brand } = useSettings().settings
  const { send } = useSender()
  const [outcome, setOutcome] = useState<{ state: keyof Tally; to: string; channel: Channel }>()
  const [problem, setProblem] = useState('')
  const blank: Draft = { channel: 'email', subject: `Your message to ${brand.name}`, message: '' }
  const form = useForm<Draft>({ resolver: zodResolver(outgoingSchema), defaultValues: drafts.current.get(id) ?? blank })
  const { register, watch, setValue, formState } = form
  const { errors, isSubmitting } = formState
  const { channel, message } = watch()
  const to = channel === 'email' ? email : phone

  useEffect(() => {
    const { unsubscribe } = watch((value) => void drafts.current.set(id, value as Draft))
    return unsubscribe
  }, [watch, drafts, id])

  const submit = form.handleSubmit(async (draft) => {
    setProblem('')
    setOutcome(undefined)
    try {
      const tally = await send({ ...draft, recipients: [to] })
      const state = (['failed', 'sent', 'simulated', 'skipped'] as const).find((each) => tally[each] > 0) ?? 'failed'
      setOutcome({ state, to, channel: draft.channel })
      // A simulated reply reached nobody, so the person still needs an answer and the words are kept.
      if (tally.sent === 0) return
      form.reset({ ...blank, channel: draft.channel })
      drafts.current.delete(id)
      onReplied()
    } catch (error) {
      setProblem(showServerErrors(error, form))
    }
  })

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <h3 className="text-2xl">Reply</h3>
      {phone && sms_consent && (
        <Tabs
          label="Reply by"
          value={channel}
          options={[
            { value: 'email', label: 'Email' },
            { value: 'sms', label: 'SMS' },
          ]}
          onChange={(next) => {
            setValue('channel', next)
            form.clearErrors()
          }}
        />
      )}
      <p className="text-sm text-muted">
        To <span className="font-medium break-all text-ink">{to}</span>
        {channel === 'sms' && '. They agreed to receive texts.'}
        {phone && !sms_consent && '. They did not agree to texts, so there is no SMS reply.'}
      </p>
      {channel === 'email' && <Input label="Subject" {...register('subject')} error={errors.subject?.message} />}
      <Textarea
        label="Message"
        rows={channel === 'email' ? 7 : 4}
        hint={channel === 'sms' ? <SmsCount message={message} /> : 'Leave an empty line between paragraphs.'}
        {...register('message')}
        error={errors.message?.message}
      />
      {problem && <Notice kind="error">{problem} Your reply is still here, and trying again will not deliver it twice.</Notice>}
      {outcome && (
        <Notice kind={outcome.state === 'failed' ? 'error' : outcome.state === 'sent' ? 'success' : 'info'}>
          <StatusBadge status={outcome.state === 'skipped' ? 'Not sent' : outcome.state} />
          <p className="mt-2">
            {outcome.channel === 'email' ? 'Email' : 'SMS'} to {outcome.to}. {OUTCOMES[outcome.state]} {outcome.state === 'failed' && TRY_AGAIN[outcome.channel]}
          </p>
        </Notice>
      )}
      <Button type="submit" busy={isSubmitting} className="self-start">
        {channel === 'email' ? 'Send email' : 'Send SMS'}
      </Button>
    </form>
  )
}
