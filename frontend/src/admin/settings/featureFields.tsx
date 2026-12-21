import { Controller } from 'react-hook-form'
import { Switch } from '../../components/ui/Field'
import type { Feature } from '../../lib/types'
import { Group } from './Lists'
import type { FormOf } from './SectionForm'

type Row = [name: Feature, label: string, hint: string]

const FUNCTIONS: Row[] = [
  ['join_form', 'Join form', 'The form on the join page and at the foot of the home page. Switched off, visitors see your contact details instead.'],
  ['newsletter', 'Newsletter sign-up', 'The email field at the foot of every page.'],
  ['theme_switch', 'Light and dark switch', 'The button at the top of every page. Switched off, everybody gets the theme chosen under Brand.'],
]

const EFFECTS: Row[] = [
  ['compare', 'Sketch to mural slider', 'Home page, opening. Visitors drag between the chalk sketch and the finished mural.'],
  ['exploded', 'Emblem that comes apart', 'Home page. The emblem separates into its layers as people scroll.'],
  ['gravity', 'Falling letters', 'Home page, and the page shown for a wrong address. Letters drop and pile up.'],
  ['particles', 'Picture made of dots', 'Story page, at the top. Points of colour gather into the artwork.'],
  ['spotlight', 'Lamp in the dark', 'Story page, near the end. Visitors move a lamp over the darkened mural.'],
  ['split_flap', 'Departure board', 'Updates page, at the top. Headlines turn over letter by letter.'],
  ['liquid', 'Pictures that ripple', 'Gallery, and wherever its pictures hang. A picture moves like cloth under the pointer.'],
  ['magnetic', 'Letters that lean', 'Foot of every page. The tagline leans towards the pointer.'],
  ['reveal', 'Fade in on scroll', 'Every page. Parts appear gently as people reach them.'],
]

export function FeatureFields({ form }: { form: FormOf<'features'> }) {
  const switches = (rows: Row[]) => (
    <div className="divide-y divide-line">
      {rows.map(([name, label, hint]) => (
        <div key={name} className="py-3 first:pt-0">
          <Controller control={form.control} name={name} render={({ field }) => <Switch label={label} hint={hint} checked={field.value} onChange={field.onChange} />} />
        </div>
      ))}
    </div>
  )
  return (
    <>
      <Group title="What visitors can use">{switches(FUNCTIONS)}</Group>
      <Group title="Movement" hint="Switched off, the words and pictures stay where they are and simply keep still. People who ask their device for less movement never see these.">
        {switches(EFFECTS)}
      </Group>
    </>
  )
}
