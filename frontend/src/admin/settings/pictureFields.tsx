import { Controller } from 'react-hook-form'
import { Textarea } from '../../components/ui/Field'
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
}

const SLOTS: Slot[] = [
  { url: 'sketch_url', label: 'First picture in the opening slider', hint: 'Home page. The finished picture is the main artwork under Home opening, and the two should have the same shape. If you change only that one, the slider makes way for it.', supplied: 'sketch-640' },
  {
    url: 'portrait_url',
    label: 'Portrait made of dots',
    hint: 'Story page, at the top. A picture with a clear shape on a plain or see-through background works best.',
    supplied: 'emblem-480',
    alt: { name: 'portrait_alt', original: 'Two figures clasp hands inside a heart of woven cloth, drawn in points of colour.' },
  },
  {
    url: 'story_left_url',
    label: 'Left of the story',
    hint: 'Story page, on wide screens. A tall picture works best.',
    supplied: 'detail-figure-left',
    alt: { name: 'story_left_alt', original: 'Detail of the mural: the left-hand figure in profile, edged in orange.' },
  },
  {
    url: 'story_right_url',
    label: 'Right of the story',
    hint: 'Story page, on wide screens. A tall picture works best.',
    supplied: 'detail-figure-right',
    alt: { name: 'story_right_alt', original: 'Detail of the mural: the right-hand figure in profile, edged in green.' },
  },
  {
    url: 'story_hands_url',
    label: 'Above the story',
    hint: 'Story page, on phones and tablets, in place of the two tall pictures. A wide picture works best.',
    supplied: 'detail-hands',
    alt: { name: 'story_hands_alt', original: 'Detail of the mural: two hands clasped over a gold map of Africa.' },
  },
  {
    url: 'lamp_url',
    label: 'Picture under the lamp',
    hint: 'Story page, near the end. Visitors find it with the lamp.',
    supplied: 'mural-640',
    alt: {
      name: 'lamp_alt',
      original: 'The whole mural: two figures clasp hands over a map of Africa, inside a heart of woven cloth, above the words African Union, Unity in Love.',
    },
  },
]

export function PictureFields({ form }: { form: FormOf<'pictures'> }) {
  const { control, register, setValue, formState } = form
  return (
    <ul className="flex flex-col">
      {SLOTS.map(({ url, label, hint, supplied, alt }) => (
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
                  if (alt) setValue(alt.name, next ? (media?.alt ?? '') : alt.original, { shouldDirty: true })
                }}
                error={fieldState.error?.message}
              />
            )}
          />
          {alt && <Textarea label="Described in words" rows={3} hint="For people who cannot see it." {...register(alt.name)} aria-label={`${label}, described in words`} error={formState.errors[alt.name]?.message} />}
        </li>
      ))}
    </ul>
  )
}
