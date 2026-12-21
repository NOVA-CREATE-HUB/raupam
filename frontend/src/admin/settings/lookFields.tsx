import { Controller, useFieldArray } from 'react-hook-form'
import { Input, Select, Switch, Textarea } from '../../components/ui/Field'
import { MediaPicker } from '../library/MediaPicker'
import { countThatFit, MENU_ROOM } from '../../site/SiteHeader'
import { LinkField } from '../ui/LinkField'
import { AddButton, Group, RowTools } from './Lists'
import type { FormOf } from './SectionForm'

/** Describes the supplied mural. The same as defaultSettings.hero in backend/src/services/settings.ts. */
const MURAL_ALT =
  'Mural of two silhouetted figures clasping hands over a map of Africa, inside a heart woven from kente cloth: the emblem of the Real African Union.'

const two = 'grid gap-6 md:grid-cols-2'

export function BrandFields({ form }: { form: FormOf<'brand'> }) {
  const { register, control, formState } = form
  const { errors } = formState
  return (
    <>
      <div className={two}>
        <Input label="Short name" {...register('name')} error={errors.name?.message} />
        <Input label="Full name" {...register('full_name')} error={errors.full_name?.message} />
        <Input label="Strapline" hint="Shown in the header where there is room, and under the full name in the footer. Leave empty if it would repeat the full name." {...register('strapline')} error={errors.strapline?.message} />
        <Input label="Tagline" hint="Fills the foot of every page." {...register('tagline')} error={errors.tagline?.message} />
      </div>
      <Textarea label="Motto" rows={2} className="field-sizing-content" hint="The second line in the footer, under the tagline. Leave empty to hide it." {...register('motto')} error={errors.motto?.message} />
      <div className={two}>
        <Controller
          control={control}
          name="logo_url"
          render={({ field, fieldState }) => (
            <MediaPicker label="Logo" kinds={['image']} supplied="/images/derived/lockup-640.webp" hint="Shown at the top and at the foot of every page." value={field.value} onChange={field.onChange} error={fieldState.error?.message} />
          )}
        />
        <Controller
          control={control}
          name="favicon_url"
          render={({ field, fieldState }) => (
            <MediaPicker label="Browser tab icon" kinds={['image']} supplied="/favicon-180.png" hint="A square image works best." value={field.value} onChange={field.onChange} error={fieldState.error?.message} />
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
            supplied="/images/derived/mural-640.webp"
            value={field.value}
            onChange={(url, media) => {
              field.onChange(url)
              setValue('image_alt', url ? (media?.alt ?? '') : MURAL_ALT, { shouldDirty: true, shouldValidate: formState.isSubmitted })
            }}
            error={fieldState.error?.message}
          />
        )}
      />
      <Textarea label="Artwork described in words" rows={3} hint="For people who cannot see it." {...register('image_alt')} error={errors.image_alt?.message} />
      <Group title="Buttons">
        <div className={two}>
          <Input label="First button" {...register('primary_label')} error={errors.primary_label?.message} />
          <Controller control={control} name="primary_href" render={({ field, fieldState }) => <LinkField hides label="First button goes to" value={field.value} onChange={field.onChange} error={fieldState.error?.message} />} />
          <Input label="Second button" hint="Leave empty to hide it." {...register('secondary_label')} error={errors.secondary_label?.message} />
          <Controller control={control} name="secondary_href" render={({ field, fieldState }) => <LinkField hides label="Second button goes to" value={field.value} onChange={field.onChange} error={fieldState.error?.message} />} />
        </div>
      </Group>
    </>
  )
}

/** Says when the site moves some links into its "More" menu, by the site's own measure. */
function foldingMenu(items: { label: string }[]) {
  if (countThatFit(items, MENU_ROOM.lg) >= items.length) return
  const wide = countThatFit(items, MENU_ROOM.xl) >= items.length
  return `These labels are too long to fit beside the logo${wide ? ' on a small laptop' : ''}, so some links move into the “More” menu${wide ? ' there' : ' on every screen'}. Shorten a label or remove a link to keep them all in view.`
}

export function NavigationFields({ form }: { form: FormOf<'navigation'> }) {
  const { register, control, formState, watch } = form
  const { errors } = formState
  const { fields, append, move, remove } = useFieldArray({ control, name: 'items' })
  const items = watch('items')
  const folds = foldingMenu(items)
  return (
    <>
      <ul className="flex flex-col gap-5">
        {fields.map((field, i) => (
          <li key={field.id} className="flex flex-wrap items-start gap-x-3 gap-y-2 max-md:border-b max-md:pb-5">
            <div className="grid min-w-0 flex-1 basis-64 gap-3 sm:grid-cols-2">
              <Input label="Label" {...register(`items.${i}.label`)} error={errors.items?.[i]?.label?.message} />
              <Controller control={control} name={`items.${i}.href`} render={({ field: link, fieldState }) => <LinkField hides label="Goes to" value={link.value} onChange={link.onChange} error={fieldState.error?.message} />} />
            </div>
            <div className="md:mt-7.5">
              <RowTools name={`${items[i]?.label || 'new'} link`} index={i} count={fields.length} onMove={move} onRemove={() => remove(i)} />
            </div>
          </li>
        ))}
      </ul>
      {(errors.items?.root?.message ?? errors.items?.message) && <p className="border-l border-accent pl-3 text-sm font-medium">{errors.items?.root?.message ?? errors.items?.message}</p>}
      {folds && (
        <p role="status" className="border-l border-accent pl-3 text-sm font-medium">
          {folds}
        </p>
      )}
      {fields.length < 8 ? <AddButton onClick={() => append({ label: '', href: '/' })}>Add a link</AddButton> : <p className="text-sm text-muted">Eight links is the most the menu holds.</p>}
      <Group title="Menu button" hint="The one coloured button at the end of the menu.">
        <div className={two}>
          <Input label="Label" {...register('cta_label')} error={errors.cta_label?.message} />
          <Controller control={control} name="cta_href" render={({ field, fieldState }) => <LinkField hides label="Goes to" value={field.value} onChange={field.onChange} error={fieldState.error?.message} />} />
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
