import { motion } from 'framer-motion'
import { Pin } from 'lucide-react'
import { useState } from 'react'
import { Controller } from 'react-hook-form'
import { Input, Switch, Textarea } from '../../components/ui/Field'
import { RichText } from '../content/editor/RichText'
import type { HomePart } from '../../lib/types'
import { Group, RowTools } from './Lists'
import type { FormOf } from './SectionForm'

const PARTS: Record<HomePart, [label: string, hint: string]> = {
  counts: ['Counts strip', 'Three production engines, three structural layers, five leadership stages, twelve pillars, each linking to its part of the site.'],
  engines: ['Three production engines', 'The engines shown as a loop. Edit them under Content, Production engines.'],
  pillars: ['12 pillars', 'The grid of pillars, each linking to its page. Edit them under Content, Pillars.'],
  rhythm: ['Annual rhythm', 'The four quarters, with the current one marked. Edit it under Annual rhythm.'],
  publications: ['Latest publications', 'Three publications: the flagship first, then the newest.'],
  symbol: ['Our symbol', 'The emblem, taken apart, with a short text. Edit the text under Our symbol.'],
  join: ['Call to join', 'An invitation to the join page. Its words are under Site wording.'],
}

/** The order of the home page from top to bottom, and which of its parts show. */
export function HomeSectionsFields({ form }: { form: FormOf<'sections'> }) {
  const order = form.watch('order')
  const [moved, setMoved] = useState('')

  const move = (from: number, to: number) => {
    const next = [...order]
    next.splice(to, 0, ...next.splice(from, 1))
    form.setValue('order', next, { shouldDirty: true })
    setMoved(`${PARTS[order[from]!][0]} is now ${to + 1} of ${order.length}.`)
  }

  return (
    <div>
      <div className="flex items-start gap-2 pb-4 sm:gap-4">
        <span className="grid size-11 shrink-0 place-items-center text-muted sm:-ml-3.5 sm:w-22">
          <Pin size={17} strokeWidth={1.75} aria-hidden="true" />
        </span>
        <div className="min-w-0 pt-2.5">
          <p className="text-sm font-semibold">Opening</p>
          <p className="text-sm text-muted">Always first. Change it under Home opening.</p>
        </div>
      </div>
      <ol aria-label="Parts of the home page, top to bottom">
        {order.map((part, i) => {
          const [label, hint] = PARTS[part]
          return (
            <motion.li key={part} layout="position" transition={{ duration: 0.25, ease: 'easeOut' }} className="flex items-start gap-2 border-t bg-surface py-4 sm:gap-4">
              <RowTools name={label} index={i} count={order.length} onMove={move} className="shrink-0 max-sm:flex-col sm:-ml-3.5" />
              <div className="min-w-0 flex-1">
                <Controller control={form.control} name={part} render={({ field }) => <Switch label={label} hint={hint} checked={field.value} onChange={field.onChange} />} />
              </div>
            </motion.li>
          )
        })}
      </ol>
      <p role="status" className="sr-only">
        {moved}
      </p>
    </div>
  )
}

const QUARTERS = [1, 2, 3, 4] as const

/** The annual rhythm: four quarters, always, and which one is under way. */
export function RhythmFields({ form }: { form: FormOf<'rhythm'> }) {
  const { register, control, formState, watch } = form
  const { errors } = formState
  const quarters = watch('quarters')
  return (
    <>
      <Input label="Heading" {...register('heading')} error={errors.heading?.message} />
      <Textarea label="Introduction" rows={3} {...register('intro')} error={errors.intro?.message} />
      <Controller
        control={control}
        name="current"
        render={({ field }) => (
          <fieldset>
            <legend className="text-sm font-semibold">Current quarter</legend>
            <p className="mt-1 text-sm text-muted">Marked on the home page as the one under way.</p>
            <div className="mt-3 flex flex-wrap rounded-md bg-neutral-fill p-1 text-neutral sm:w-fit">
              {[0, ...QUARTERS].map((value) => (
                <label
                  key={value}
                  className="grid min-h-11 flex-1 cursor-pointer place-items-center rounded-sm px-4 text-sm font-medium whitespace-nowrap transition-colors has-checked:bg-surface has-checked:font-semibold has-checked:shadow-soft has-focus-visible:outline-2 has-focus-visible:outline-accent dark:has-checked:bg-muted/35"
                >
                  <input type="radio" name="rhythm-current" className="sr-only" checked={field.value === value} onChange={() => field.onChange(value)} />
                  {value === 0 ? 'None' : quarters[value - 1]?.label || `Q${value}`}
                </label>
              ))}
            </div>
          </fieldset>
        )}
      />
      {QUARTERS.map((n, i) => {
        const problem = errors.quarters?.[i]
        return (
          <Group key={n} title={`${quarters[i]?.label || `Q${n}`}: ${quarters[i]?.title || 'Untitled'}`}>
            <div className="grid gap-5 md:grid-cols-[8rem_minmax(0,1fr)]">
              <Input label="Label" {...register(`quarters.${i}.label`)} error={problem?.label?.message} />
              <Input label="Title" {...register(`quarters.${i}.title`)} error={problem?.title?.message} />
            </div>
            <Textarea label="More about it (optional)" rows={2} className="field-sizing-content" {...register(`quarters.${i}.body`)} error={problem?.body?.message} />
          </Group>
        )
      })}
    </>
  )
}

/** "Our symbol": the emblem section of the home page. */
export function SymbolFields({ form }: { form: FormOf<'symbol'> }) {
  const { register, control, formState } = form
  return (
    <>
      <Input label="Heading" {...register('heading')} error={formState.errors.heading?.message} />
      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold">Text</span>
        <Controller
          control={control}
          name="body"
          render={({ field, fieldState }) => <RichText label="Text" compact value={field.value} onChange={field.onChange} error={fieldState.error?.message} />}
        />
        <p className="text-sm text-muted">Shown beside the emblem. The pictures of the emblem are part of the site; the effect can be switched off under Effects and features.</p>
      </div>
    </>
  )
}
