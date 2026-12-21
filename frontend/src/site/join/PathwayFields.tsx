import { Info } from 'lucide-react'
import { useId } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import { ACADEMY_TRACKS, FUND_INTERESTS, POLICY_REQUESTS, SCHOOL_LEVELS, type Pathway } from '../../../../backend/src/shared/kinds'
import { Checkbox } from '../../components/ui/Checkbox'
import { Input, Select } from '../../components/ui/Field'
import { useSettings, useWords } from '../../lib/settings'
import { BoxRow, Problem, Tiles } from './Choice'
import type { Values } from './schema'

type Form = UseFormReturn<Values>

const FUND_NOTICE = 'Registering interest is not an offer of investment and no money is collected on this site.'

/** What only the chosen pathway asks for. */
export function PathwayFields({ pathway, form }: { pathway: Pathway; form: Form }) {
  if (pathway === 'chapter') return <ChapterFields form={form} />
  if (pathway === 'academy') return <AcademyFields form={form} />
  if (pathway === 'fund') return <FundFields form={form} />
  return <PolicyFields form={form} />
}

function ChapterFields({ form }: { form: Form }) {
  const words = useWords()
  const id = useId()
  const {
    register,
    watch,
    formState: { errors },
  } = form
  const minor = watch('under_18')
  const level = watch('level')
  const school = level === 'high_school' ? 'join.school_label_high' : level ? 'join.school_label_campus' : 'join.school_label'
  return (
    <>
      <Tiles legend={words('join.level_label')} options={SCHOOL_LEVELS} field={register('level')} error={errors.level?.message} />
      <Input label={words(school)} autoComplete="organization" error={errors.school?.message} {...register('school')} />
      <div>
        <BoxRow strong box={<Checkbox aria-controls={`${id}-guardian`} aria-expanded={minor} {...register('under_18')} />}>
          {words('join.under_18_label')}
        </BoxRow>
      </div>
      <div id={`${id}-guardian`} hidden={!minor} className="border-l-2 border-gold pl-5 sm:pl-7">
        {minor && (
          <div className="flex flex-col gap-7">
            <p className="max-w-[56ch] text-base">{words('join.guardian_note')}</p>
            <div className="grid gap-7 sm:grid-cols-2">
              <Input label={words('join.guardian_name_label')} error={errors.guardian_name?.message} {...register('guardian_name')} />
              <Input
                label={words('join.guardian_email_label')}
                type="email"
                inputMode="email"
                error={errors.guardian_email?.message}
                {...register('guardian_email')}
              />
            </div>
            <div>
              <BoxRow
                box={
                  <Checkbox
                    aria-invalid={Boolean(errors.guardian_consent)}
                    aria-describedby={errors.guardian_consent ? `${id}-consent-error` : undefined}
                    {...register('guardian_consent')}
                  />
                }
              >
                {words('join.guardian_consent_label')}
              </BoxRow>
              <Problem id={`${id}-consent-error`}>{errors.guardian_consent?.message}</Problem>
            </div>
          </div>
        )}
      </div>
    </>
  )
}

function AcademyFields({ form }: { form: Form }) {
  const words = useWords()
  const { pipeline } = useSettings().settings.story ?? {}
  const {
    register,
    formState: { errors },
  } = form
  const stages = (pipeline ?? []).filter((stage) => stage.name)
  return (
    <>
      <Tiles legend={words('join.track_label')} options={ACADEMY_TRACKS} field={register('track')} error={errors.track?.message} className="sm:grid-cols-2" />
      {stages.length ? (
        <Select label={words('join.stage_label')} hint={words('join.stage_hint')} error={errors.stage?.message} {...register('stage')}>
          <option value="">{words('join.choose')}</option>
          {stages.map(({ name, ages }, i) => {
            const text = `${i + 1}. ${name}${ages ? ` (${ages})` : ''}`
            return (
              <option key={text} value={text}>
                {text}
              </option>
            )
          })}
          <option value={words('join.stage_unsure')}>{words('join.stage_unsure')}</option>
        </Select>
      ) : (
        <Input label={words('join.stage_label')} error={errors.stage?.message} {...register('stage')} />
      )}
    </>
  )
}

function FundFields({ form }: { form: Form }) {
  const words = useWords()
  const id = useId()
  // The safeguard always shows, so an emptied setting falls back to the owner's own sentence.
  const fund_notice = useSettings().settings.join.fund_notice?.trim() || FUND_NOTICE
  const {
    register,
    formState: { errors },
  } = form
  return (
    <>
      <p id={`${id}-notice`} className="flex gap-4 border border-gold bg-surface p-5 text-base font-semibold sm:p-6 sm:text-lg">
        <Info size={22} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
        <span>{fund_notice}</span>
      </p>
      <Tiles
        many
        legend={words('join.interests_label')}
        options={FUND_INTERESTS}
        field={register('interests')}
        error={errors.interests?.message}
        hint={words('join.interests_hint')}
        note={`${id}-notice`}
      />
    </>
  )
}

function PolicyFields({ form }: { form: Form }) {
  const words = useWords()
  const {
    register,
    formState: { errors },
  } = form
  return (
    <>
      <Tiles legend={words('join.request_label')} options={POLICY_REQUESTS} field={register('request')} error={errors.request?.message} className="sm:grid-cols-2" />
      <Input label={words('join.organisation_label')} autoComplete="organization" error={errors.organisation?.message} {...register('organisation')} />
    </>
  )
}
