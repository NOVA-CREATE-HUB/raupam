import { Check, TriangleAlert } from 'lucide-react'
import { useEffect, useId, useState, type ReactNode } from 'react'
import { Controller } from 'react-hook-form'
import { Button } from '../../components/ui/Button'
import { Select } from '../../components/ui/Field'
import { contrast } from '../../lib/colour'
import type { Theme, ThemeColour } from '../../lib/types'
import { ConfirmDialog } from '../ui'
import { Group } from './Lists'
import type { FormOf } from './SectionForm'
import { LOGO_COLOURS } from './themeDefaults'
import { BODY_FONTS, declareFonts, DISPLAY_FONTS, ThemePreview, whole } from './ThemePreview'

type Field = [name: ThemeColour, label: string]

const LIGHT: Field[] = [
  ['ground', 'Page background'],
  ['surface', 'Panels'],
  ['ink', 'Main text'],
  ['muted', 'Softer text'],
  ['accent', 'Buttons and accents'],
  ['line', 'Thin lines'],
]
const DARK: Field[] = [
  ['dark_ground', 'Page background'],
  ['dark_surface', 'Panels'],
  ['dark_ink', 'Main text'],
  ['dark_muted', 'Softer text'],
  ['dark_accent', 'Accents'],
  ['dark_line', 'Thin lines'],
]
const CLOTH: Field[] = [
  ['sun', 'Yellow thread'],
  ['leaf', 'Green thread'],
  ['gold', 'Fine gold lines'],
]

/** WCAG AA for text of ordinary size. */
const READABLE = 4.5

/** Says which texts would be hard to read, and which way to change them. */
function hardToRead(theme: Theme, dark: boolean) {
  const at = (name: 'ground' | 'surface' | 'ink' | 'muted' | 'accent') => whole(theme, dark ? `dark_${name}` : name)
  const texts = [
    ['Main text', at('ink')],
    ['Softer text', at('muted')],
    ['Text in the accent colour', at('accent')],
  ] as const
  const places = [
    ['the page background', at('ground')],
    ['panels', at('surface')],
  ] as const
  return texts.flatMap(([text, front]) => {
    const poor = places.filter(([, back]) => contrast(front, back) < READABLE)
    if (!poor.length) return []
    const lighter = contrast(front, '#000000') > contrast(poor[0]![1], '#000000')
    return [`${text} would be hard to read on ${poor.map(([place]) => place).join(' and ')}. Make the text ${lighter ? 'lighter' : 'darker'}, or what is behind it ${lighter ? 'darker' : 'lighter'}.`]
  })
}

export function ThemeFields({ form }: { form: FormOf<'theme'> }) {
  const { register, watch, setValue } = form
  const theme = watch()
  const [asking, setAsking] = useState(false)
  const colours = Object.entries(LOGO_COLOURS) as [ThemeColour, string][]
  const original = colours.every(([name, value]) => theme[name].toLowerCase() === value)

  useEffect(() => void declareFonts(), [])

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p className="max-w-[48ch] text-sm text-muted">Choose a square to pick a colour, or type its code. The samples change as you go. The site changes when you save.</p>
        <Button variant="outline" disabled={original} onClick={() => setAsking(true)}>
          {original ? 'These are the logo colours' : 'Back to the logo colours'}
        </Button>
      </div>

      <ColourGroup form={form} title="Light" fields={LIGHT} problems={hardToRead(theme, false)}>
        <ThemePreview theme={theme} />
      </ColourGroup>
      <ColourGroup form={form} title="Dark" fields={DARK} problems={hardToRead(theme, true)}>
        <ThemePreview theme={theme} dark />
      </ColourGroup>
      <ColourGroup
        form={form}
        title="Cloth and highlights"
        hint="The woven cloth, the green band behind the falling letters, and the thin gold lines. The same in light and dark."
        fields={CLOTH}
      >
        <ClothPreview theme={theme} />
      </ColourGroup>

      <Group title="Fonts">
        <div className="grid gap-6 md:grid-cols-2">
          <Select label="Headings" {...register('display_font')}>
            <Fonts fonts={DISPLAY_FONTS} original="cormorant" />
          </Select>
          <Select label="Everything else" {...register('body_font')}>
            <Fonts fonts={BODY_FONTS} original="jakarta" />
          </Select>
        </div>
        <div className="rounded-md bg-bg px-5 py-5">
          <p className="text-3xl leading-tight font-medium" style={{ fontFamily: DISPLAY_FONTS[theme.display_font].stack }}>
            A union starts between two people.
          </p>
          <p className="mt-2 max-w-[56ch] text-sm" style={{ fontFamily: BODY_FONTS[theme.body_font].stack }}>
            Kente is made in narrow strips, woven one at a time, then sewn edge to edge until they are strong enough to wear.
          </p>
        </div>
      </Group>

      <ConfirmDialog
        open={asking}
        title="Back to the logo colours?"
        confirmLabel="Use the logo colours"
        onClose={() => setAsking(false)}
        onConfirm={() => {
          for (const [name, value] of colours) setValue(name, value, { shouldDirty: true, shouldValidate: true })
          setAsking(false)
        }}
      >
        <p>All fifteen colours go back to the ones that came with the site. Your fonts stay as they are, and nothing changes for visitors until you save.</p>
      </ConfirmDialog>
    </>
  )
}

const Fonts = ({ fonts, original }: { fonts: Record<string, { name: string }>; original: string }) =>
  Object.entries(fonts).map(([key, { name }]) => (
    <option key={key} value={key}>
      {name}
      {key === original ? ' (original)' : ''}
    </option>
  ))

interface ColourGroupProps {
  form: FormOf<'theme'>
  title: string
  hint?: string
  fields: Field[]
  /** Left out for colours that never carry text of their own. */
  problems?: string[]
  children: ReactNode
}

/** The sample sits beside its colours, so the effect of a change is always in view. */
function ColourGroup({ form, title, hint, fields, problems, children }: ColourGroupProps) {
  return (
    <Group title={title} hint={hint}>
      <div className="grid items-start gap-x-8 gap-y-6 md:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
        <div className="md:order-2">{children}</div>
        <div className="flex min-w-0 flex-col gap-5">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] items-end gap-x-4 gap-y-5">
            {fields.map(([name, label]) => (
              <Controller
                key={name}
                control={form.control}
                name={name}
                render={({ field, fieldState }) => <ColourField label={label} group={title} original={LOGO_COLOURS[name]} value={field.value} onChange={field.onChange} error={fieldState.error?.message} />}
              />
            ))}
          </div>
          <div role="status" className="flex flex-col gap-2 text-sm">
            {!problems ? null : problems.length ? (
              problems.map((problem) => (
                <p key={problem} className="flex gap-2 font-medium">
                  <TriangleAlert size={16} strokeWidth={2} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
                  {problem}
                </p>
              ))
            ) : (
              <p className="flex gap-2 text-muted">
                <Check size={16} strokeWidth={2} aria-hidden="true" className="mt-0.5 shrink-0" />
                Text in these colours is easy to read.
              </p>
            )}
          </div>
        </div>
      </div>
    </Group>
  )
}

interface ColourFieldProps {
  label: string
  /** Light and dark share their labels, so people using a screen reader hear which one this is. */
  group: string
  original: string
  value: string
  onChange: (value: string) => void
  error?: string
}

/** Turns "ab421c" and "#abc" into a whole colour code once somebody has finished typing. */
const tidy = (value: string) => {
  const code = value.trim().toLowerCase().replace(/^#?/, '#')
  return /^#[0-9a-f]{3}$/.test(code) ? `#${[...code.slice(1)].map((c) => c + c).join('')}` : code
}

function ColourField({ label, group, original, value, onChange, error }: ColourFieldProps) {
  const id = useId()
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
        <span className="sr-only">, {group}</span>
      </label>
      <div className="flex">
        <input
          type="color"
          aria-label={`${label}, ${group}: pick a colour`}
          value={/^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : original}
          onChange={(event) => onChange(event.target.value)}
          className="size-12 shrink-0 cursor-pointer appearance-none rounded-l-md border border-r-0 border-muted/60 bg-surface p-1 [&::-moz-color-swatch]:rounded-sm [&::-moz-color-swatch]:border-0 [&::-webkit-color-swatch]:rounded-sm [&::-webkit-color-swatch]:border [&::-webkit-color-swatch]:border-muted/30 [&::-webkit-color-swatch-wrapper]:p-0"
        />
        <input
          id={id}
          type="text"
          spellCheck={false}
          autoCapitalize="none"
          autoComplete="off"
          maxLength={7}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={() => tidy(value) !== value && onChange(tidy(value))}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-note` : undefined}
          className="h-12 w-full min-w-0 rounded-r-md border border-muted/60 bg-surface px-3 text-base tabular-nums hover:border-ink focus:border-ink aria-invalid:border-accent md:text-sm"
        />
      </div>
      {error && (
        <p id={`${id}-note`} className="text-sm font-medium">
          {error}
        </p>
      )}
    </div>
  )
}

/** The green band of the home page under a strip of the cloth's own colours. */
function ClothPreview({ theme }: { theme: Theme }) {
  const leaf = whole(theme, 'leaf')
  const ink = whole(theme, 'dark_ink')
  const threads = ['sun', 'leaf', 'accent', 'ink'] as const
  return (
    <figure aria-label="How the cloth colours look" className="overflow-hidden rounded-md border">
      <div className="flex h-9">
        {[...threads, ...threads, ...threads].map((name, i) => (
          <span key={i} className={i % 3 ? 'flex-1' : 'flex-2'} style={{ background: whole(theme, name) }} />
        ))}
      </div>
      <div className="px-4 py-6" style={{ background: leaf, color: contrast(leaf, ink) >= READABLE ? ink : contrast(leaf, '#ffffff') >= READABLE ? '#ffffff' : '#14100e' }}>
        <p className="border-b pb-2 text-2xl leading-tight font-medium" style={{ borderColor: whole(theme, 'gold'), fontFamily: DISPLAY_FONTS[theme.display_font].stack }}>
          Held together, we stand.
        </p>
      </div>
    </figure>
  )
}
