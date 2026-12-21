import { TriangleAlert } from 'lucide-react'
import { useEffect, useId } from 'react'
import { flushSync } from 'react-dom'
import type { FieldErrors, UseFormReturn } from 'react-hook-form'
import { Link } from 'react-router-dom'
import type { Pathway } from '../../../../backend/src/shared/kinds'
import type { Thread } from '../../components/Cloth'
import { Button } from '../../components/ui/Button'
import { Checkbox } from '../../components/ui/Checkbox'
import { Input, Textarea } from '../../components/ui/Field'
import { api, ApiError } from '../../lib/api'
import { useSettings, useWords } from '../../lib/settings'
import { useToast } from '../../lib/toast'
import { BoxRow, Problem } from './Choice'
import { PathwayFields } from './PathwayFields'
import type { PathwayOption } from './pathways'
import { FIELD_ORDER, toPayload, type Values } from './schema'

export interface Sent {
  thread: Thread | null
  name: string
  email: string
  pathway: Pathway
}

interface PathwayFormProps {
  option: PathwayOption
  /** Kept by the page, so that what was typed survives a change of pathway. */
  form: UseFormReturn<Values>
  onSent: (sent: Sent) => void
}

/** The form of one pathway: its own questions first, then the ones that everybody answers. */
export function PathwayForm({ option, form, onSent }: PathwayFormProps) {
  const toast = useToast()
  const words = useWords()
  const { newsletter } = useSettings().settings.features
  const ids = useId()
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = form

  const minor = option.key === 'chapter' && watch('under_18')
  const hasPhone = watch('phone').trim() !== ''

  // No texts to someone under 18, and none to a number that is not there. No news to someone under 18 either.
  useEffect(() => {
    if (!hasPhone || minor) setValue('sms_consent', false)
  }, [hasPhone, minor, setValue])
  useEffect(() => {
    if (minor) setValue('newsletter', false)
  }, [minor, setValue])

  const focusFirstProblem = (found: FieldErrors<Values>) => {
    const first = FIELD_ORDER.find((name) => found[name])
    if (first) setFocus(first)
  }

  const submit = handleSubmit(async (values) => {
    try {
      const { thread } = await api.post<{ thread: Thread | null }>('/submissions', toPayload(values))
      onSent({ thread, name: values.full_name.trim().split(/\s+/)[0]!, email: values.email.trim(), pathway: values.pathway as Pathway })
      toast(words('join.thanks', { name: values.full_name.trim().split(/\s+/)[0]! }))
    } catch (problem) {
      const { message, fields } = problem instanceof ApiError ? problem : new ApiError(0, 'Something went wrong. Please try again.')
      // The server may name a pathway field on its own or inside details.
      const named = Object.fromEntries(Object.entries(fields).map(([name, text]) => [name.replace(/^details\./, ''), text]))
      const known = FIELD_ORDER.filter((name) => named[name])
      for (const name of known) setError(name, { type: 'server', message: named[name] })
      // A problem with no field of its own on this form is said in words under the button.
      const loose = Object.entries(named)
        .filter(([name]) => !(FIELD_ORDER as readonly string[]).includes(name))
        .map(([, text]) => text)
      // Drawn at once, so that focus has somewhere to go: the button that had it was switched off meanwhile.
      flushSync(() => setError('root', { message: loose.length ? loose.join(' ') : message }))
      if (known[0]) setFocus(known[0])
      else document.getElementById(`${ids}-root`)?.focus()
    }
  }, focusFirstProblem)

  return (
    <form onSubmit={submit} noValidate aria-labelledby="join-form-heading" className="flex flex-col gap-8">
      <PathwayFields pathway={option.key} form={form} />

      <div className="grid gap-7 sm:grid-cols-2">
        <Input label={words('join.name_label')} autoComplete="name" error={errors.full_name?.message} {...register('full_name')} />
        <Input label={words('join.email_label')} type="email" inputMode="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
      </div>

      <div className="grid items-start gap-7 sm:grid-cols-2">
        <Input label={words('join.country_label')} autoComplete="country-name" error={errors.country?.message} {...register('country')} />
        <div className="flex flex-col gap-1">
          <Input
            label={words('join.phone_label')}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="024 123 4567"
            hint={words('join.phone_hint')}
            error={errors.phone?.message}
            {...register('phone')}
          />
          {hasPhone && !minor && <BoxRow box={<Checkbox {...register('sms_consent')} />}>{words('join.sms_consent')}</BoxRow>}
        </div>
      </div>

      <Textarea label={words('join.message_label')} rows={6} error={errors.message?.message} {...register('message')} />

      <div>
        <BoxRow
          box={<Checkbox aria-invalid={Boolean(errors.consent)} aria-describedby={errors.consent ? `${ids}-consent-error` : undefined} {...register('consent')} />}
        >
          {words('join.consent_label')}
        </BoxRow>
        <Problem id={`${ids}-consent-error`}>{errors.consent?.message}</Problem>
        {newsletter && !minor && <BoxRow box={<Checkbox {...register('newsletter')} />}>{words('join.newsletter_label')}</BoxRow>}
      </div>

      {/* Hidden from people. Bots fill it in. */}
      <div aria-hidden="true" className="absolute left-[-9999px]">
        <label>
          Website
          <input type="text" tabIndex={-1} autoComplete="off" {...register('website')} />
        </label>
      </div>

      <div className="flex flex-col items-start gap-5">
        {errors.root && (
          <p id={`${ids}-root`} role="alert" tabIndex={-1} className="flex gap-2 text-sm font-medium outline-none">
            <TriangleAlert size={16} strokeWidth={2} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
            <span>{errors.root.message} {words('join.kept')}</span>
          </p>
        )}
        <Button type="submit" busy={isSubmitting} className="min-h-13 px-9 text-base max-sm:w-full">
          {words('join.button')}
        </Button>
        <p className="text-sm text-muted">
          {words('join.privacy')}{' '}
          {words('join.privacy_link') && (
            <Link to={words('footer.privacy_path')} className="text-ink underline decoration-accent underline-offset-4">
              {words('join.privacy_link')}
            </Link>
          )}
        </p>
      </div>
    </form>
  )
}
