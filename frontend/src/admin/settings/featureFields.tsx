import { Controller, useWatch } from 'react-hook-form'
import { Switch } from '../../components/ui/Field'
import type { Feature } from '../../lib/types'
import { Group } from './Lists'
import type { FormOf } from './SectionForm'

type Row = [name: Feature, label: string, hint: string]

const FUNCTIONS: Row[] = [
  ['join_form', 'Join form', 'The form on the join page. Switched off, visitors see your contact details instead.'],
  ['newsletter', 'Newsletter sign-up', 'The email field at the foot of every page.'],
  ['theme_switch', 'Light and dark switch', 'The button at the top of every page. Switched off, everybody gets the theme chosen under Brand.'],
  ['cookie_banner', 'Cookie choice', 'A banner on the first visit asks before YouTube and Vimeo videos load, with a link in the footer to change it. Switched off, videos load straight away.'],
]

const EFFECTS: Row[] = [
  ['compare', 'Sketch to mural slider', 'Home page, opening. Visitors drag between the chalk sketch and the finished mural.'],
  ['exploded', 'Emblem that comes apart', 'Home page. The emblem separates into its layers as people scroll.'],
  ['gravity', 'Falling letters', 'The page shown for a wrong address. Letters drop and pile up.'],
  ['particles', 'Picture made of dots', 'About page, at the top. Points of colour gather into the artwork.'],
  ['spotlight', 'Lamp in the dark', 'About page. Visitors move a lamp over the darkened mural.'],
  ['split_flap', 'Departure board', 'Publications page. Titles turn over letter by letter.'],
  ['liquid', 'Pictures that ripple', 'Library, on its walls of pictures. A picture moves like cloth under the pointer.'],
  ['magnetic', 'Letters that lean', 'Foot of every page. The tagline leans towards the pointer.'],
  ['footer', 'Footer that draws in', 'Foot of every page. It arrives tall, then closes up as people reach it.'],
  ['reveal', 'Fade in on scroll', 'Our work, programmes, publications, the Library and pages made of sections. Parts appear gently as people reach them.'],
]

export function FeatureFields({ form }: { form: FormOf<'features'> }) {
  const moving = useWatch({ control: form.control, name: 'motion' })
  const switches = (rows: Row[], disabled = false) => (
    <div className="divide-y divide-line">
      {rows.map(([name, label, hint]) => (
        <div key={name} className="py-3 first:pt-0">
          <Controller control={form.control} name={name} render={({ field }) => <Switch label={label} hint={hint} checked={field.value} onChange={field.onChange} disabled={disabled} />} />
        </div>
      ))}
    </div>
  )
  return (
    <>
      <Group title="What visitors can use">{switches(FUNCTIONS)}</Group>
      <Group title="Movement" hint="Switched off, the words and pictures stay where they are and simply keep still. People who ask their device for less movement never see these.">
        <div className="border-b border-line pb-5 mb-5">
          <Controller
            control={form.control}
            name="motion"
            render={({ field }) => (
              <Switch
                label="All animations"
                hint={field.value ? 'Switch this off and the whole site keeps still for every visitor. The effects below can still be switched one by one.' : 'Off. The whole site keeps still for every visitor, whatever is set below. Words and pictures stay where they are.'}
                checked={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </div>
        {switches(EFFECTS, !moving)}
      </Group>
    </>
  )
}
