import { zodResolver } from '@hookform/resolvers/zod'
import { useCallback, useEffect, useRef, type ReactNode } from 'react'
import { useForm, type DefaultValues, type Resolver, type UseFormReturn } from 'react-hook-form'
import type { AdminSettings } from '../../lib/types'
import { showServerErrors } from './formErrors'
import { schemas } from './schemas'
import { SectionFrame, showFirstProblem } from './SectionFrame'
import { useSectionSave } from './useSectionSave'

/** The two wording catalogues have a form of their own, WordForm. */
export type FormKey = Exclude<keyof AdminSettings, 'words' | 'messages'>
export type FormOf<K extends FormKey> = UseFormReturn<AdminSettings[K]>

interface SectionFormProps<K extends FormKey> {
  name: K
  title: string
  description: string
  sitePath?: string
  value: AdminSettings[K]
  onDirty: (name: FormKey, dirty: boolean) => void
  onSaved: (settings: AdminSettings) => void
  children: (form: FormOf<K>) => ReactNode
}

const MARKED = 'Some details need another look. They are marked above.'

/** One section with its own Save button. The server replaces the whole section each time. */
export function SectionForm<K extends FormKey>({ name, title, description, sitePath, value, onDirty, onSaved, children }: SectionFormProps<K>) {
  const form = useForm<AdminSettings[K]>({
    resolver: zodResolver(schemas[name] as never) as unknown as Resolver<AdminSettings[K]>,
    defaultValues: value as DefaultValues<AdminSettings[K]>,
  })
  const { reset, getValues } = form
  const { errors, isDirty, submitCount } = form.formState
  const element = useRef<HTMLFormElement>(null)
  const sent = useRef('')
  const load = useCallback((stored: AdminSettings[K]) => reset(stored), [reset])
  const section = useSectionSave({
    name,
    value,
    dirty: isDirty,
    load,
    adopt: (stored) => (JSON.stringify(getValues()) === sent.current ? reset(stored) : reset(stored, { keepValues: true, keepDirty: true })),
    explain: (error) => showServerErrors(error, form as never),
    onSaved,
  })

  useEffect(() => onDirty(name, isDirty), [name, isDirty, onDirty])
  // After each attempt to save. The library only finds fields it registered, which leaves out the simple lists.
  useEffect(() => showFirstProblem(element.current), [submitCount])

  const submit = form.handleSubmit(
    async (values) => {
      if (section.saving) return
      sent.current = JSON.stringify(getValues())
      await section.save(values)
    },
    () => section.setProblem(MARKED),
  )

  return (
    <SectionFrame
      ref={element}
      title={title}
      description={description}
      sitePath={sitePath}
      dirty={isDirty}
      busy={section.saving}
      saved={section.saved}
      problem={section.problem === MARKED && !Object.keys(errors).length ? '' : section.problem}
      conflict={section.conflict}
      onSubmit={submit}
      onDiscard={() => {
        reset()
        section.setProblem('')
      }}
    >
      {children(form)}
    </SectionFrame>
  )
}
