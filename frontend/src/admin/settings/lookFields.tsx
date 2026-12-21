import { Controller, useFieldArray } from 'react-hook-form'
import { Input, Select, Switch, Textarea } from '../../components/ui/Field'
import type { Settings } from '../../lib/types'
import { MediaPicker } from '../library/MediaPicker'
import { AddButton, Group, RowTools } from './Lists'
import type { FormOf } from './SectionForm'

const two = 'grid gap-6 md:grid-cols-2'

export function BrandFields({ form }: { form: FormOf<'brand'> }) {
  const { register, control, formState } = form
  const { errors } = formState
  return (
    <>
      <div className={two}>
        <Input label="Short name" {...register('name')} error={errors.name?.message} />
        <Input label="Full name" {...register('full_name')} error={errors.full_name?.message} />
        <Input label="Strapline" hint="Shown beside the full name." {...register('strapline')} error={errors.strapline?.message} />
        <Input label="Tagline" hint="Fills the foot of every page." {...register('tagline')} error={errors.tagline?.message} />
      </div>
      <div className={two}>
        <Controller
          control={control}
          name="logo_url"
          render={({ field, fieldState }) => (
            <MediaPicker label="Logo" kinds={['image']} hint="Leave empty to use the emblem and name supplied with the site." value={field.value} onChange={field.onChange} error={fieldState.error?.message} />
          )}
        />
        <Controller
          control={control}
          name="favicon_url"
          render={({ field, fieldState }) => (
            <MediaPicker label="Browser tab icon" kinds={['image']} hint="A square image works best. Leave empty to use the emblem." value={field.value} onChange={field.onChange} error={fieldState.error?.message} />
          )}
        />
      </div>
      <Select label="Theme for first-time visitors" hint="People can switch at any time, and the site remembers their choice." {...register('default_theme')} error={errors.default_theme?.message}>
        <option value="system">Follow their device</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </Select>
    </>
  )
}

export function HeroFields({ form }: { form: FormOf<'hero'> }) {
  const { register, control, setValue, formState } = form
  const { errors } = formState
  return (
    <>
      <Input label="Headline" {...register('headline')} error={errors.headline?.message} />
      <Textarea label="Introduction" rows={3} {...register('subtitle')} error={errors.subtitle?.message} />
      <Textarea label="Mission line" rows={2} hint="One sentence under the introduction. Leave empty to hide it." {...register('mission')} error={errors.mission?.message} />
      <Controller
        control={control}
        name="image_url"
        render={({ field, fieldState }) => (
          <MediaPicker
            label="Main artwork"
            kinds={['image']}
            hint="Leave empty to use the mural supplied with the site."
            value={field.value}
            onChange={(url, media) => {
              field.onChange(url)
              if (media?.alt) setValue('image_alt', media.alt, { shouldDirty: true })
            }}
            error={fieldState.error?.message}
          />
        )}
      />
      <Textarea label="Artwork described in words" rows={3} hint="For people who cannot see it." {...register('image_alt')} error={errors.image_alt?.message} />
      <Group title="Buttons">
        <div className={two}>
          <Input label="First button" {...register('primary_label')} error={errors.primary_label?.message} />
          <Input label="First button goes to" {...register('primary_href')} error={errors.primary_href?.message} />
          <Input label="Second button" hint="Leave empty to hide it." {...register('secondary_label')} error={errors.secondary_label?.message} />
          <Input label="Second button goes to" {...register('secondary_href')} error={errors.secondary_href?.message} />
        </div>
      </Group>
    </>
  )
}

const HOME_SECTIONS: [keyof Settings['sections'], string, string][] = [
  ['emblem', 'The emblem', 'The artwork, taken apart layer by layer.'],
  ['story', 'Story', 'The opening of your story, with a link to the rest.'],
  ['initiatives', 'Initiatives', 'What you are working on.'],
  ['updates', 'Updates', 'The latest news.'],
  ['gallery', 'Gallery', 'A selection from the gallery.'],
  ['join', 'Join', 'The cloth and the form people write through.'],
]

export function HomeSectionsFields({ form }: { form: FormOf<'sections'> }) {
  return (
    <div className="flex flex-col divide-y divide-line">
      {HOME_SECTIONS.map(([name, label, hint]) => (
        <div key={name} className="py-3 first:pt-0">
          <Controller control={form.control} name={name} render={({ field }) => <Switch label={label} hint={hint} checked={field.value} onChange={field.onChange} />} />
        </div>
      ))}
    </div>
  )
}

export function NavigationFields({ form }: { form: FormOf<'navigation'> }) {
  const { register, control, formState, watch } = form
  const { errors } = formState
  const { fields, append, move, remove } = useFieldArray({ control, name: 'items' })
  const items = watch('items')
  return (
    <>
      <ul className="flex flex-col gap-5">
        {fields.map((field, i) => (
          <li key={field.id} className="flex flex-wrap items-start gap-x-3 gap-y-2 max-md:border-b max-md:pb-5">
            <div className="grid min-w-0 flex-1 basis-64 gap-3 sm:grid-cols-2">
              <Input label="Label" {...register(`items.${i}.label`)} error={errors.items?.[i]?.label?.message} />
              <Input label="Goes to" {...register(`items.${i}.href`)} error={errors.items?.[i]?.href?.message} />
            </div>
            <div className="md:mt-7.5">
              <RowTools name={`${items[i]?.label || 'new'} link`} index={i} count={fields.length} onMove={move} onRemove={() => remove(i)} />
            </div>
          </li>
        ))}
      </ul>
      {(errors.items?.root?.message ?? errors.items?.message) && <p className="border-l border-accent pl-3 text-sm font-medium">{errors.items?.root?.message ?? errors.items?.message}</p>}
      {fields.length < 8 ? <AddButton onClick={() => append({ label: '', href: '/' })}>Add a link</AddButton> : <p className="text-sm text-muted">Eight links is the most the menu holds.</p>}
      <Group title="Menu button" hint="The one coloured button at the end of the menu.">
        <div className={two}>
          <Input label="Label" {...register('cta_label')} error={errors.cta_label?.message} />
          <Input label="Goes to" {...register('cta_href')} error={errors.cta_href?.message} />
        </div>
      </Group>
    </>
  )
}

export function NoticeFields({ form }: { form: FormOf<'notice'> }) {
  const { register, control, formState } = form
  return (
    <>
      <Controller control={control} name="enabled" render={({ field }) => <Switch label="Show the notice" checked={field.value} onChange={field.onChange} />} />
      <Textarea label="Notice" rows={3} {...register('text')} error={formState.errors.text?.message} />
    </>
  )
}
