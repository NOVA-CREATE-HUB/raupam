import { ChevronRight } from 'lucide-react'
import { useId } from 'react'
import { Controller, useFieldArray, type FieldPath } from 'react-hook-form'
import { Input, Textarea } from '../../components/ui/Field'
import type { Settings } from '../../lib/types'
import { RichText } from '../content/editor/RichText'
import { MediaPicker } from '../library/MediaPicker'
import { AddButton, Group, RowTools, TextList } from './Lists'
import type { FormOf } from './SectionForm'

type Form = FormOf<'story'>
type About = Settings['story']
type Lines = 'roles' | 'supports' | 'safeguards'

/** A simple list of lines of the About page. */
function LinesField({ form, name, one, max, hint }: { form: Form; name: Lines | `structure.${number}.organs`; one: string; max: number; hint?: string }) {
  const { isSubmitted } = form.formState
  return (
    <Controller
      control={form.control}
      name={name as FieldPath<About>}
      render={({ field, fieldState }) => (
        <TextList
          label={one}
          addLabel={`Add ${one.toLowerCase()}`}
          ordered
          max={max}
          hint={hint}
          values={field.value as string[]}
          onChange={(next) => form.setValue(name as Lines, next, { shouldDirty: true, shouldValidate: isSubmitted })}
          errors={fieldState.error as never}
        />
      )}
    />
  )
}

/** One entry of a longer list, folded to a line so the list stays easy to scan. Open while it has a problem. */
function Entry({ title, meta, open, tools, children }: { title: string; meta?: string; open?: boolean; tools: React.ReactNode; children: React.ReactNode }) {
  const id = useId()
  return (
    <li className="relative border-b last:border-b-0">
      <details open={open} className="group">
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 py-2 pr-36 [&::-webkit-details-marker]:hidden">
          <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-muted transition-transform group-open:rotate-90" />
          <span id={id} className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{title}</span>
            {meta && <span className="block truncate text-sm text-muted">{meta}</span>}
          </span>
        </summary>
        <div className="flex flex-col gap-5 pt-2 pb-6 pl-7">{children}</div>
      </details>
      {/* Beside the summary rather than in it, so its buttons do not open and close the entry. */}
      <div className="absolute top-1.5 right-0">{tools}</div>
    </li>
  )
}

function Shift({ form }: { form: Form }) {
  const { register, control, formState, watch } = form
  const { fields, append, move, remove } = useFieldArray({ control, name: 'shift' })
  const pairs = watch('shift')
  return (
    <Group title="The shift we make" hint="Each line: what RAU-PAM moves away from, and what it builds instead.">
      <ul className="flex flex-col gap-4">
        {fields.map((field, i) => {
          const problem = formState.errors.shift?.[i]
          return (
            <li key={field.id} className="flex flex-wrap items-start gap-x-3 gap-y-2 max-md:border-b max-md:pb-4">
              <div className="grid min-w-0 flex-1 basis-64 gap-3 sm:grid-cols-2">
                <Input label="From" {...register(`shift.${i}.from`)} error={problem?.from?.message} />
                <Input label="To" {...register(`shift.${i}.to`)} error={problem?.to?.message} />
              </div>
              <div className="md:mt-7.5">
                <RowTools name={`${pairs[i]?.from || 'new'} line`} index={i} count={fields.length} onMove={move} onRemove={() => remove(i)} />
              </div>
            </li>
          )
        })}
      </ul>
      {fields.length < 8 && <AddButton onClick={() => append({ from: '', to: '' })}>Add a line</AddButton>}
    </Group>
  )
}

function Structure({ form }: { form: Form }) {
  const { register, control, formState, watch } = form
  const { fields, append, move, remove } = useFieldArray({ control, name: 'structure' })
  const layers = watch('structure')
  return (
    <Group title="Structure" hint="The layers of the institution, from the top. Each has its role, how far ahead it plans, and its organs.">
      <ul>
        {fields.map((field, i) => {
          const problem = formState.errors.structure?.[i]
          const name = layers[i]?.name || 'New layer'
          const tools = <RowTools name={name} index={i} count={fields.length} onMove={move} onRemove={() => remove(i)} />
          return (
            <Entry key={field.id} title={name} meta={[layers[i]?.role, layers[i]?.horizon].filter(Boolean).join(' · ')} open={Boolean(problem) || !layers[i]?.name} tools={tools}>
              <div className="grid gap-5 md:grid-cols-2">
                <Input label="Name" {...register(`structure.${i}.name`)} error={problem?.name?.message} />
                <Input label="Plans ahead" hint="Such as “7–10 years”." {...register(`structure.${i}.horizon`)} error={problem?.horizon?.message} />
              </div>
              <Input label="Role" {...register(`structure.${i}.role`)} error={problem?.role?.message} />
              <fieldset className="flex min-w-0 flex-col gap-3">
                <legend className="mb-3 text-sm font-semibold">Organs</legend>
                <LinesField form={form} name={`structure.${i}.organs`} one="Organ" max={12} />
              </fieldset>
            </Entry>
          )
        })}
      </ul>
      {fields.length < 6 && <AddButton onClick={() => append({ name: '', role: '', horizon: '', organs: [] })}>Add a layer</AddButton>}
    </Group>
  )
}

function Pipeline({ form }: { form: Form }) {
  const { register, control, formState, watch } = form
  const { fields, append, move, remove } = useFieldArray({ control, name: 'pipeline' })
  const stages = watch('pipeline')
  return (
    <Group title="Leadership pipeline" hint="The stages in order. Their numbers follow the order here.">
      <ul>
        {fields.map((field, i) => {
          const problem = formState.errors.pipeline?.[i]
          const name = stages[i]?.name || 'New stage'
          const tools = <RowTools name={`stage ${i + 1}`} index={i} count={fields.length} onMove={move} onRemove={() => remove(i)} />
          return (
            <Entry key={field.id} title={`Stage ${i + 1}: ${name}`} meta={stages[i]?.ages ? `Ages ${stages[i]!.ages}` : undefined} open={Boolean(problem) || !stages[i]?.name} tools={tools}>
              <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_12rem]">
                <Input label="Name" {...register(`pipeline.${i}.name`)} error={problem?.name?.message} />
                <Input label="Ages" hint="Such as “15–20”." {...register(`pipeline.${i}.ages`)} error={problem?.ages?.message} />
              </div>
              <Textarea label="What happens at this stage" rows={3} className="field-sizing-content" {...register(`pipeline.${i}.body`)} error={problem?.body?.message} />
            </Entry>
          )
        })}
      </ul>
      {fields.length < 8 && <AddButton onClick={() => append({ name: '', ages: '', body: '' })}>Add a stage</AddButton>}
      <fieldset className="mt-4 flex min-w-0 flex-col gap-3">
        <legend className="mb-1 text-sm font-semibold">Supporting mechanisms</legend>
        <p className="mb-2 text-sm text-muted">Shown under the stages, such as the mentorship chain and the oath.</p>
        <LinesField form={form} name="supports" one="Mechanism" max={8} />
      </fieldset>
    </Group>
  )
}

function Leadership({ form }: { form: Form }) {
  const { register, control, formState, watch } = form
  const { fields, append, move, remove } = useFieldArray({ control, name: 'leadership' })
  const people = watch('leadership')
  const teams = [...new Set(people.map(({ team }) => team.trim()).filter(Boolean))]
  const listId = useId()
  return (
    <Group title="Leadership" hint="Grouped by team on the About page, in this order. Write “To be confirmed” until a person is named. With nobody here, the page leaves this part out.">
      <datalist id={listId}>
        {teams.map((team) => (
          <option key={team} value={team} />
        ))}
      </datalist>
      <ul>
        {fields.map((field, i) => {
          const problem = formState.errors.leadership?.[i]
          const person = people[i]
          const title = [person?.role, person?.team].filter(Boolean).join(', ') || 'New person'
          const tools = <RowTools name={`${person?.name || 'person'}, ${title}`} index={i} count={fields.length} onMove={move} onRemove={() => remove(i)} />
          return (
            <Entry key={field.id} title={title} meta={person?.name || 'No name yet'} open={Boolean(problem) || !person?.name} tools={tools}>
              <div className="grid gap-5 md:grid-cols-2">
                <Input label="Name" hint="“To be confirmed” until named." {...register(`leadership.${i}.name`)} error={problem?.name?.message} />
                <Input label="Role" hint="Such as Chair or Lead." {...register(`leadership.${i}.role`)} error={problem?.role?.message} />
              </div>
              <Input label="Team" list={listId} hint="People with the same team are shown together. Pick one already used, or type a new one." {...register(`leadership.${i}.team`)} error={problem?.team?.message} />
              <Textarea label="About them" rows={3} {...register(`leadership.${i}.bio`)} error={problem?.bio?.message} />
              <Controller
                control={control}
                name={`leadership.${i}.image_url`}
                render={({ field: picture, fieldState }) => (
                  <MediaPicker label={`Portrait of ${person?.name || `person ${i + 1}`}`} kinds={['image']} value={picture.value} onChange={picture.onChange} error={fieldState.error?.message} />
                )}
              />
            </Entry>
          )
        })}
      </ul>
      {fields.length < 40 && (
        <AddButton onClick={() => append({ name: 'To be confirmed', role: '', team: teams.at(-1) ?? '', bio: '', image_url: '' })}>Add a person</AddButton>
      )}
    </Group>
  )
}

/** The About page, part by part, in the order the page shows them. */
export function AboutFields({ form }: { form: Form }) {
  const { register, control, formState } = form
  const { errors } = formState
  return (
    <>
      <Input label="Heading" {...register('heading')} error={errors.heading?.message} />
      <Group title="Our mandate" hint="A plain summary of the preamble, then the roles the Constitution gives RAU-PAM. The page links to the Constitution after them.">
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold">Introduction</span>
          <Controller
            control={control}
            name="intro"
            render={({ field, fieldState }) => <RichText label="Introduction" compact value={field.value} onChange={field.onChange} error={fieldState.error?.message} />}
          />
        </div>
        <fieldset className="flex min-w-0 flex-col gap-3">
          <legend className="mb-3 text-sm font-semibold">Roles</legend>
          <LinesField form={form} name="roles" one="Role" max={8} />
        </fieldset>
      </Group>
      <Shift form={form} />
      <Structure form={form} />
      <Pipeline form={form} />
      <Group title="Safeguards" hint="What keeps the institution honest, one per line.">
        <LinesField form={form} name="safeguards" one="Safeguard" max={12} />
      </Group>
      <Leadership form={form} />
    </>
  )
}
