import { Controller, useFieldArray, type Path } from 'react-hook-form'
import { Input, Textarea } from '../../components/ui/Field'
import { RichText } from '../content/editor/RichText'
import { MediaPicker } from '../library/MediaPicker'
import { AddButton, Group, RowTools, TextList } from './Lists'
import type { FormOf } from './SectionForm'

const TEXTS = [
  ['mission', 'Mission'],
  ['vision', 'Vision'],
] as const

export function StoryFields({ form }: { form: FormOf<'story'> }) {
  const { register, control, formState } = form
  const { errors } = formState
  return (
    <>
      <Input label="Heading" {...register('heading')} error={errors.heading?.message} />
      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold">Story</span>
        <Controller
          control={control}
          name="body"
          render={({ field, fieldState }) => <RichText label="Story" compact value={field.value} onChange={field.onChange} error={fieldState.error?.message} />}
        />
      </div>
      {TEXTS.map(([name, label]) => (
        <div key={name} className="flex flex-col gap-2">
          <span className="text-sm font-semibold">{label}</span>
          <Controller
            control={control}
            name={name}
            render={({ field, fieldState }) => <RichText label={label} compact placeholder="Leave empty to keep this off the page" value={field.value} onChange={field.onChange} error={fieldState.error?.message} />}
          />
        </div>
      ))}
      <Leadership form={form} />
    </>
  )
}

function Leadership({ form }: { form: FormOf<'story'> }) {
  const { register, control, formState, watch } = form
  const { fields, append, move, remove } = useFieldArray({ control, name: 'leadership' })
  const people = watch('leadership')
  return (
    <Group title="Leadership" hint="Shown on the story page in this order. With nobody here, the page leaves this part out.">
      <ul className="flex flex-col gap-8">
        {fields.map((field, i) => {
          const errors = formState.errors.leadership?.[i]
          const name = people[i]?.name || `person ${i + 1}`
          return (
            <li key={field.id} className="flex flex-col gap-5 border-b pb-8">
              <div className="flex items-center justify-between gap-4">
                <h3 className="min-w-0 truncate text-xl">{people[i]?.name || 'New person'}</h3>
                <RowTools name={name} index={i} count={fields.length} onMove={move} onRemove={() => remove(i)} />
              </div>
              <div className="grid gap-5 md:grid-cols-2">
                <Input label="Name" {...register(`leadership.${i}.name`)} error={errors?.name?.message} />
                <Input label="Role" {...register(`leadership.${i}.role`)} error={errors?.role?.message} />
              </div>
              <Textarea label="About them" rows={3} {...register(`leadership.${i}.bio`)} error={errors?.bio?.message} />
              <Controller
                control={control}
                name={`leadership.${i}.image_url`}
                render={({ field: picture, fieldState }) => <MediaPicker label={`Portrait of ${name}`} kinds={['image']} value={picture.value} onChange={picture.onChange} error={fieldState.error?.message} />}
              />
            </li>
          )
        })}
      </ul>
      {fields.length < 30 && <AddButton onClick={() => append({ name: '', role: '', bio: '', image_url: '' })}>Add a person</AddButton>}
    </Group>
  )
}

export function JoinFields({ form }: { form: FormOf<'join'> }) {
  const { register, formState, watch, setValue } = form
  const { errors, isSubmitted } = formState
  return (
    <>
      <Input label="Heading" {...register('heading')} error={errors.heading?.message} />
      <Textarea label="Introduction" rows={4} {...register('intro')} error={errors.intro?.message} />
      <Group
        title="What people can write about"
        hint="Each choice gives its messages one colour in the cloth. If you rename or remove one, messages already sent stay in the cloth, in another colour."
      >
        <TextList
          label="Choice"
          addLabel="Add a choice"
          ordered
          max={8}
          values={watch('categories')}
          onChange={(next) => setValue('categories' as Path<{ categories: string[] }>, next, { shouldDirty: true, shouldValidate: isSubmitted })}
          errors={errors.categories as never}
        />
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
