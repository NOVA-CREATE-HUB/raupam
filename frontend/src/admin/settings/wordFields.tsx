import { useFieldArray } from 'react-hook-form'
import { PATHWAYS } from '../../../../backend/src/shared/kinds'
import { Input, Textarea } from '../../components/ui/Field'
import { AddButton, Group, RowTools } from './Lists'
import type { FormOf } from './SectionForm'

export function JoinFields({ form }: { form: FormOf<'join'> }) {
  const { register, formState } = form
  const { errors } = formState
  return (
    <>
      <Input label="Heading" {...register('heading')} error={errors.heading?.message} />
      <Textarea label="Introduction" rows={4} {...register('intro')} error={errors.intro?.message} />
      <Group title="Pathways" hint="The four ways to join, in this order on the page. Each has its own form; its questions are fixed, and their labels are under Site wording.">
        <ol className="flex flex-col gap-6">
          {PATHWAYS.map((pathway, i) => (
            <li key={pathway} className="flex flex-col gap-4 border-b pb-6 last:border-b-0 last:pb-0">
              <p className="text-xs font-semibold tracking-wide text-muted uppercase">
                Pathway {i + 1} <span className="font-normal normal-case">(link: /join?path={pathway})</span>
              </p>
              <Input label="Name" {...register(`pathways.${pathway}.label`)} error={errors.pathways?.[pathway]?.label?.message} />
              <Textarea label="Description" rows={2} className="field-sizing-content" {...register(`pathways.${pathway}.description`)} error={errors.pathways?.[pathway]?.description?.message} />
            </li>
          ))}
        </ol>
      </Group>
      <Group title="Notices">
        <Textarea
          label="Cooperative Fund notice"
          rows={2}
          hint="Shown with the Cooperative Fund pathway. It must make clear that no money is collected on this site; take legal advice before changing it."
          {...register('fund_notice')}
          error={errors.fund_notice?.message}
        />
        <Input label="When no chapter is listed" hint="Shown in the chapter finder until a chapter is published under Content, Chapters." {...register('chapters_empty')} error={errors.chapters_empty?.message} />
      </Group>
    </>
  )
}

export function ContactFields({ form }: { form: FormOf<'contact'> }) {
  const { register, formState } = form
  const { errors } = formState
  return (
    <>
      <div className="grid gap-6 md:grid-cols-2">
        <Input label="Email" type="email" {...register('email')} error={errors.email?.message} />
        <Input label="Phone" type="tel" {...register('phone')} error={errors.phone?.message} />
      </div>
      <Textarea label="Address" rows={3} {...register('address')} error={errors.address?.message} />
    </>
  )
}

export function SocialFields({ form }: { form: FormOf<'social'> }) {
  const { register, control, formState, watch } = form
  const { fields, append, move, remove } = useFieldArray({ control, name: 'links' })
  const links = watch('links')
  return (
    <>
      {fields.length > 0 ? (
        <ul className="flex flex-col gap-5">
          {fields.map((field, i) => {
            const errors = formState.errors.links?.[i]
            return (
              <li key={field.id} className="flex flex-wrap items-start gap-x-3 gap-y-2 max-md:border-b max-md:pb-5">
                <div className="grid min-w-0 flex-1 basis-64 gap-3 sm:grid-cols-[1fr_2fr]">
                  <Input label="Network" {...register(`links.${i}.label`)} error={errors?.label?.message} />
                  <Input label="Address" type="url" placeholder="https://" {...register(`links.${i}.url`)} error={errors?.url?.message} />
                </div>
                <div className="md:mt-7.5">
                  <RowTools name={`${links[i]?.label || 'new'} link`} index={i} count={fields.length} onMove={move} onRemove={() => remove(i)} />
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted">No social links yet, so the footer leaves them out.</p>
      )}
      {fields.length < 10 && <AddButton onClick={() => append({ label: '', url: '' })}>Add a link</AddButton>}
    </>
  )
}
