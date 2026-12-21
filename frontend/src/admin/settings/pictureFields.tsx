import { Controller } from 'react-hook-form'
import { Input, Textarea } from '../../components/ui/Field'
import { JOIN_PICTURES } from '../../../../backend/src/shared/join-pictures'
import { PATHWAYS } from '../../../../backend/src/shared/kinds'
import type { Settings } from '../../lib/types'
import { MediaPicker } from '../library/MediaPicker'
import type { FormOf } from './SectionForm'

type Pictures = Settings['pictures']
type Named<End extends string> = Extract<keyof Pictures, `${string}_${End}`>

interface Slot {
  url: Named<'url'>
  label: string
  hint: string
  /** The artwork that came with the site. Its description matches defaultSettings.pictures in the backend. */
  supplied: string
  alt?: { name: Named<'alt'>; original: string }
  /** Who took it. Changes with the picture, like the description. */
  credit?: { name: Named<'credit'>; original: string }
}

const SLOTS: Slot[] = [
  { url: 'sketch_url', label: 'First picture in the opening slider', hint: 'Home page. The finished picture is the main artwork under Home opening, and the two should have the same shape. If you change only that one, the slider makes way for it.', supplied: 'sketch-640' },
  {
    url: 'portrait_url',
    label: 'Portrait made of dots',
    hint: 'About page, at the top. A picture with a clear shape on a plain or see-through background works best.',
    supplied: 'emblem-480',
    alt: { name: 'portrait_alt', original: 'The emblem of the Real African Union, drawn in points of colour: two figures clasp hands inside a heart of woven cloth.' },
  },
  {
    url: 'lamp_url',
    label: 'Picture under the lamp',
    hint: 'Where the mural is revealed with the lamp. Visitors find it by moving the light.',
    supplied: 'mural-640',
    alt: {
      name: 'lamp_alt',
      original: 'The whole mural of the Real African Union: two figures clasp hands over a map of Africa, inside a heart of woven cloth.',
    },
  },
]

const JOIN_NAMES = { chapter: 'Join: chapter', academy: 'Join: Leadership Academy', fund: 'Join: Cooperative Fund', policy: 'Join: policy, partnership or press' }

/** One beside each way to join. */
const JOIN_SLOTS: Slot[] = PATHWAYS.map((key) => ({
  url: `join_${key}_url`,
  label: JOIN_NAMES[key],
  hint: 'Join page, beside the options, then behind the form of this one. A wide picture works best, with its subject on the right, because the form lies over the left. Use one you have permission to publish.',
  supplied: `join-${key}-800`,
  alt: { name: `join_${key}_alt`, original: JOIN_PICTURES[key].alt },
  credit: { name: `join_${key}_credit`, original: JOIN_PICTURES[key].credit },
}))

export function PictureFields({ form }: { form: FormOf<'pictures'> }) {
  const { control, register, setValue, formState } = form
  return (
    <ul className="flex flex-col">
      {[...SLOTS, ...JOIN_SLOTS].map(({ url, label, hint, supplied, alt, credit }) => (
        <li key={url} className="grid gap-x-8 gap-y-5 border-t py-7 first:border-t-0 first:pt-0 last:pb-0 md:grid-cols-2">
          <Controller
            control={control}
            name={url}
            render={({ field, fieldState }) => (
              <MediaPicker
                label={label}
                kinds={['image']}
                hint={hint}
                supplied={`/images/derived/${supplied}.webp`}
                value={field.value}
                onChange={(next, media) => {
                  field.onChange(next)
                  // The description belongs to the picture, so the old one never stays behind.
                  const change = { shouldDirty: true, shouldValidate: formState.isSubmitted }
                  if (alt) setValue(alt.name, next ? (media?.alt ?? '') : alt.original, change)
                  if (credit) setValue(credit.name, next ? (media?.credit ?? '') : credit.original, change)
                }}
                error={fieldState.error?.message}
              />
            )}
          />
          {alt && (
            <div className="flex flex-col gap-5">
              <Textarea label="Described in words" rows={3} hint="For people who cannot see it." {...register(alt.name)} aria-label={`${label}, described in words`} error={formState.errors[alt.name]?.message} />
              {credit && <Input label="Photo credit" hint="Shown in the corner of the picture. Leave it empty if none is needed." {...register(credit.name)} aria-label={`${label}, photo credit`} error={formState.errors[credit.name]?.message} />}
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}
