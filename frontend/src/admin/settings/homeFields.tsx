import { motion } from 'framer-motion'
import { Pin } from 'lucide-react'
import { useState } from 'react'
import { Controller } from 'react-hook-form'
import { Switch } from '../../components/ui/Field'
import type { HomePart } from '../../lib/types'
import { RowTools } from './Lists'
import type { FormOf } from './SectionForm'

const PARTS: Record<HomePart, [label: string, hint: string]> = {
  emblem: ['Emblem, taken apart', 'The artwork comes apart layer by layer, with a few words on each.'],
  divided: ['Falling letters', 'One line drops letter by letter, and a second stands up in its place. The words are under Site wording.'],
  story: ['Story', 'The opening of your story, with a link to the rest.'],
  initiatives: ['Initiatives', 'What you are working on.'],
  updates: ['Updates', 'The latest news.'],
  gallery: ['Gallery', 'A selection from the gallery.'],
  join: ['Join', 'The cloth and the form people write through.'],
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
