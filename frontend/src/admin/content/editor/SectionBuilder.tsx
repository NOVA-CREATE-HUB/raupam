import { ArrowDown, ArrowUp, Plus, Trash2, Undo2 } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { Input, Select, Textarea } from '../../../components/ui/Field'
import type { Section } from '../../../lib/types'
import { MediaPicker } from '../../library/MediaPicker'
import { RichText } from './RichText'

type Kind = Section['kind']
type Of<K extends Kind> = Extract<Section, { kind: K }>

const KINDS: { [K in Kind]: { name: string; about: string; blank: Of<K> } } = {
  hero: { name: 'Opening', about: 'A large heading over a picture', blank: { kind: 'hero', heading: '', body: '', image_url: '', image_alt: '' } },
  text_image: {
    name: 'Text and image',
    about: 'A paragraph beside a picture',
    blank: { kind: 'text_image', heading: '', body: '', image_url: '', image_alt: '', image_side: 'right' },
  },
  features: { name: 'Points', about: 'Short points, each with a title', blank: { kind: 'features', heading: '', items: [{ title: '', body: '' }] } },
  testimonials: { name: 'Quotes', about: 'What people said, with their names', blank: { kind: 'testimonials', heading: '', items: [{ quote: '', name: '', role: '' }] } },
  cta: { name: 'Invitation', about: 'A heading and one button', blank: { kind: 'cta', heading: '', body: '', label: '', href: '' } },
  gallery: { name: 'Pictures', about: 'A set of images', blank: { kind: 'gallery', heading: '', images: [{ url: '', alt: '' }] } },
}

interface Props {
  value: Section[]
  onChange: (sections: Section[]) => void
  disabled: boolean
  /** Problems keyed from the section's place: "0.heading". A blank key is about the list as a whole. */
  errors: Record<string, string>
}

let nextKey = 0

export function SectionBuilder({ value, onChange, disabled, errors }: Props) {
  // Sections have no id of their own, and React needs one to keep each form's state when they move.
  const [keys, setKeys] = useState(() => value.map(() => ++nextKey))
  const [removed, setRemoved] = useState<{ at: number; section: Section }>()
  const [announcement, setAnnouncement] = useState('')
  const [adding, setAdding] = useState(false)
  const list = useRef<HTMLOListElement>(null)

  // The list was replaced from outside, for example by loading a newer version.
  if (keys.length !== value.length) setKeys(value.map(() => ++nextKey))

  const focus = (at: number, selector: string) =>
    requestAnimationFrame(() => {
      const target = list.current?.children[at]?.querySelector<HTMLElement>(selector)
      target?.focus()
    })

  function insert(at: number, section: Section) {
    setKeys(keys.toSpliced(at, 0, ++nextKey))
    onChange(value.toSpliced(at, 0, section))
    focus(at, 'input, textarea')
  }

  function move(from: number, to: number) {
    const swap = <T,>(items: T[]) => items.with(to, items[from]!).with(from, items[to]!)
    setKeys(swap(keys))
    onChange(swap(value))
    setRemoved(undefined)
    setAnnouncement(`${KINDS[value[from]!.kind].name} moved to place ${to + 1} of ${value.length}`)
    // The button just used may now be at the end of the list and switched off.
    const wanted = to < from ? 'up' : 'down'
    focus(to, `[data-move=${wanted}]:enabled, [data-move]:enabled`)
  }

  function remove(at: number) {
    setRemoved({ at, section: value[at]! })
    setKeys(keys.toSpliced(at, 1))
    onChange(value.toSpliced(at, 1))
  }

  const problemsOf = (at: number) =>
    Object.fromEntries(
      Object.entries(errors)
        .filter(([path]) => path.startsWith(`${at}.`))
        .map(([path, message]) => [path.slice(`${at}.`.length), message]),
    )

  const undo = removed && !disabled && (
    <p role="status" className="flex items-center gap-2 rounded-md bg-bg py-1 pr-1 pl-4 text-sm">
      <span className="flex-1">{KINDS[removed.section.kind].name} section removed.</span>
      <button
        type="button"
        onClick={() => {
          insert(removed.at, removed.section)
          setRemoved(undefined)
        }}
        className="inline-flex min-h-11 items-center gap-2 rounded-md px-3 font-semibold hover:bg-line"
      >
        <Undo2 size={16} aria-hidden />
        Undo
      </button>
    </p>
  )

  return (
    <section aria-labelledby="sections-title">
      <h2 id="sections-title" className="text-3xl">
        Sections
      </h2>
      <p className="mt-2 text-sm text-muted">Ready-made blocks that follow the text above, in this order.</p>
      {errors[''] && (
        <p role="alert" className="mt-3 border-l border-accent pl-3 text-sm font-medium">
          {errors['']}
        </p>
      )}
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      <ol ref={list} className="mt-6 flex flex-col gap-4">
        {value.map((section, at) => (
          <li key={keys[at]} className="rounded-lg border">
            <div className="flex items-center gap-1 border-b py-1 pr-1 pl-5">
              <h3 className="mr-auto font-sans text-sm font-semibold tracking-normal">{KINDS[section.kind].name}</h3>
              {!disabled && (
                <>
                  <IconButton data-move="up" label={`Move ${KINDS[section.kind].name} up`} disabled={at === 0} onClick={() => move(at, at - 1)}>
                    <ArrowUp size={17} />
                  </IconButton>
                  <IconButton data-move="down" label={`Move ${KINDS[section.kind].name} down`} disabled={at === value.length - 1} onClick={() => move(at, at + 1)}>
                    <ArrowDown size={17} />
                  </IconButton>
                  <IconButton label={`Remove ${KINDS[section.kind].name}`} onClick={() => remove(at)}>
                    <Trash2 size={17} />
                  </IconButton>
                </>
              )}
            </div>
            <div className="flex flex-col gap-5 p-5">
              <SectionFields section={section} errors={problemsOf(at)} disabled={disabled} onChange={(next) => onChange(value.with(at, next))} />
            </div>
          </li>
        ))}
      </ol>
      {undo && <div className="mt-4">{undo}</div>}

      {!disabled && (
        <div className="mt-5">
          <button
            type="button"
            aria-expanded={adding}
            onClick={() => setAdding(!adding)}
            className="inline-flex min-h-11 items-center gap-2 rounded-md bg-bg px-4 text-sm font-semibold transition-colors hover:bg-line"
          >
            <Plus size={17} aria-hidden className={`transition-transform ${adding ? 'rotate-45' : ''}`} />
            Add a section
          </button>
          {adding && (
            <ul className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-2">
              {(Object.keys(KINDS) as Kind[]).map((kind) => (
                <li key={kind}>
                  <button
                    type="button"
                    onClick={() => {
                      insert(value.length, structuredClone(KINDS[kind].blank))
                      setAdding(false)
                      setRemoved(undefined)
                    }}
                    className="w-full rounded-md px-4 py-3 text-left transition-colors hover:bg-bg"
                  >
                    <span className="block text-sm font-semibold">{KINDS[kind].name}</span>
                    <span className="text-sm text-muted">{KINDS[kind].about}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}

function IconButton({ label, children, ...rest }: { label: string; children: ReactNode; disabled?: boolean; onClick: () => void; 'data-move'?: string }) {
  return (
    <button type="button" aria-label={label} title={label} className="grid size-11 shrink-0 place-items-center rounded-md text-muted transition-colors enabled:hover:bg-bg enabled:hover:text-ink disabled:opacity-30" {...rest}>
      {children}
    </button>
  )
}

interface FieldsProps<S extends Section = Section> {
  section: S
  onChange: (section: S) => void
  errors: Record<string, string>
  disabled: boolean
}

function SectionFields({ section, onChange, errors, disabled }: FieldsProps) {
  const heading = <Input label="Heading" value={section.heading} error={errors.heading} onChange={(event) => onChange({ ...section, heading: event.target.value })} />

  switch (section.kind) {
    case 'hero':
    case 'text_image':
      return (
        <>
          {heading}
          <Body {...{ section, onChange, errors, disabled }} />
          <MediaPicker
            label="Image"
            kinds={['image']}
            value={section.image_url}
            error={errors.image_url}
            onChange={(image_url, media) => onChange({ ...section, image_url, image_alt: image_url ? media?.alt || section.image_alt : '' })}
          />
          {section.image_url && (
            <Input label="What the image shows" value={section.image_alt} error={errors.image_alt} onChange={(event) => onChange({ ...section, image_alt: event.target.value })} />
          )}
          {section.kind === 'text_image' && (
            <Select label="Image side" value={section.image_side} onChange={(event) => onChange({ ...section, image_side: event.target.value as 'left' | 'right' })}>
              <option value="left">Left of the text</option>
              <option value="right">Right of the text</option>
            </Select>
          )}
        </>
      )
    case 'cta':
      return (
        <>
          {heading}
          <Body {...{ section, onChange, errors, disabled }} />
          <div className="grid gap-5 sm:grid-cols-2">
            <Input label="Words on the button" value={section.label} error={errors.label} onChange={(event) => onChange({ ...section, label: event.target.value })} />
            <Input
              label="Where the button goes"
              value={section.href}
              error={errors.href}
              hint="A page such as /join, or a full address"
              onChange={(event) => onChange({ ...section, href: event.target.value })}
            />
          </div>
        </>
      )
    case 'features':
      return (
        <>
          {heading}
          <Rows
            name="point"
            rows={section.items}
            blank={{ title: '', body: '' }}
            disabled={disabled}
            onChange={(items) => onChange({ ...section, items })}
            render={(row, set, at) => (
              <>
                <Input label="Title" value={row.title} error={errors[`items.${at}.title`]} onChange={(event) => set({ ...row, title: event.target.value })} />
                <Textarea label="Text" rows={2} value={row.body} error={errors[`items.${at}.body`]} onChange={(event) => set({ ...row, body: event.target.value })} />
              </>
            )}
          />
        </>
      )
    case 'testimonials':
      return (
        <>
          {heading}
          <Rows
            name="quote"
            rows={section.items}
            blank={{ quote: '', name: '', role: '' }}
            disabled={disabled}
            onChange={(items) => onChange({ ...section, items })}
            render={(row, set, at) => (
              <>
                <Textarea label="Quote" rows={2} value={row.quote} error={errors[`items.${at}.quote`]} onChange={(event) => set({ ...row, quote: event.target.value })} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input label="Name" value={row.name} error={errors[`items.${at}.name`]} onChange={(event) => set({ ...row, name: event.target.value })} />
                  <Input label="Role (optional)" value={row.role} error={errors[`items.${at}.role`]} onChange={(event) => set({ ...row, role: event.target.value })} />
                </div>
              </>
            )}
          />
        </>
      )
    case 'gallery':
      return (
        <>
          {heading}
          <Rows
            name="picture"
            rows={section.images}
            blank={{ url: '', alt: '' }}
            disabled={disabled}
            onChange={(images) => onChange({ ...section, images })}
            render={(row, set, at) => (
              <>
                <MediaPicker label="Image" kinds={['image']} value={row.url} error={errors[`images.${at}.url`]} onChange={(url, media) => set({ url, alt: url ? media?.alt || row.alt : '' })} />
                {row.url && <Input label="What the image shows" value={row.alt} error={errors[`images.${at}.alt`]} onChange={(event) => set({ ...row, alt: event.target.value })} />}
              </>
            )}
          />
        </>
      )
  }
}

function Body<S extends Section & { body: string }>({ section, onChange, errors, disabled }: FieldsProps<S>) {
  return (
    <div className="flex flex-col gap-2">
      <span aria-hidden className="text-sm font-semibold">
        Text
      </span>
      <RichText compact label="Text" placeholder="" value={section.body} error={errors.body} disabled={disabled} onChange={(body) => onChange({ ...section, body })} />
    </div>
  )
}

interface RowsProps<T> {
  name: string
  rows: T[]
  blank: T
  disabled: boolean
  onChange: (rows: T[]) => void
  render: (row: T, set: (row: T) => void, at: number) => ReactNode
}

function Rows<T>({ name, rows, blank, disabled, onChange, render }: RowsProps<T>) {
  return (
    <div>
      <ul>
        {rows.map((row, at) => (
          <li key={at} className="flex items-start gap-2 border-t py-5">
            <div className="flex min-w-0 flex-1 flex-col gap-4">{render(row, (next) => onChange(rows.with(at, next)), at)}</div>
            {!disabled && rows.length > 1 && (
              <IconButton label={`Remove ${name} ${at + 1}`} onClick={() => onChange(rows.toSpliced(at, 1))}>
                <Trash2 size={17} />
              </IconButton>
            )}
          </li>
        ))}
      </ul>
      {!disabled && (
        <button type="button" onClick={() => onChange([...rows, blank])} className="-ml-3 inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-sm font-semibold hover:bg-bg">
          <Plus size={16} aria-hidden />
          Add a {name}
        </button>
      )}
    </div>
  )
}
