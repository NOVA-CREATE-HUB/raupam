import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowUpRight } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useForm, type DefaultValues, type Resolver, type UseFormReturn } from 'react-hook-form'
import { Button } from '../../components/ui/Button'
import { api } from '../../lib/api'
import type { AdminSettings } from '../../lib/types'
import { Notice } from '../library/Notice'
import { Panel } from '../ui'
import { showServerErrors } from './formErrors'
import { schemas } from './schemas'

export type SectionKey = keyof AdminSettings
export type FormOf<K extends SectionKey> = UseFormReturn<AdminSettings[K]>

interface SectionFormProps<K extends SectionKey> {
  name: K
  title: string
  description: string
  /** Where on the public site the result can be seen. */
  sitePath?: string
  value: AdminSettings[K]
  onDirty: (name: SectionKey, dirty: boolean) => void
  onSaved: (settings: AdminSettings) => void
  children: (form: FormOf<K>) => ReactNode
}

/** One section with its own Save button. The server replaces the whole section each time. */
export function SectionForm<K extends SectionKey>({ name, title, description, sitePath, value, onDirty, onSaved, children }: SectionFormProps<K>) {
  const form = useForm<AdminSettings[K]>({
    resolver: zodResolver(schemas[name] as never) as unknown as Resolver<AdminSettings[K]>,
    defaultValues: value as DefaultValues<AdminSettings[K]>,
  })
  const { isDirty, isSubmitting, submitCount } = form.formState
  const element = useRef<HTMLFormElement>(null)
  const [problem, setProblem] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => onDirty(name, isDirty), [name, isDirty, onDirty])
  // After each attempt to save. The library only finds fields it registered, which leaves out the simple lists.
  useEffect(() => {
    const wrong = element.current?.querySelector<HTMLElement>('[aria-invalid=true]')
    wrong?.focus({ preventScroll: true })
    wrong?.scrollIntoView({ block: 'center' })
  }, [submitCount])

  const submit = form.handleSubmit(
    async (values) => {
      setProblem('')
      setSaved(false)
      try {
        const next = await api.put<AdminSettings>('/site-settings', { key: name, value: values })
        form.reset(next[name])
        onSaved(next)
        setSaved(true)
      } catch (error) {
        setProblem(showServerErrors(error, form as never))
      }
    },
    () => {
      setSaved(false)
      setProblem('Some details need another look. They are marked above.')
    },
  )

  return (
    <form ref={element} onSubmit={submit} noValidate>
      <Panel>
        <div className="mb-7 flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
          <div>
            <h2 className="text-3xl">{title}</h2>
            <p className="mt-1.5 max-w-[56ch] text-sm text-muted">{description}</p>
          </div>
          {sitePath && (
            <a href={sitePath} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium underline decoration-line underline-offset-8 hover:decoration-accent">
              View on site
              <ArrowUpRight size={15} aria-hidden="true" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          )}
        </div>
        <div className="flex flex-col gap-6">{children(form)}</div>
        <div className={`${isDirty ? 'sticky bottom-0 z-10' : ''} -mx-5 mt-8 -mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-b-lg border-t bg-surface px-5 py-4 md:-mx-7 md:-mb-7 md:px-7`}>
          {problem && isDirty && (
            <div className="mb-2 w-full">
              <Notice kind="error">{problem}</Notice>
            </div>
          )}
          <Button type="submit" busy={isSubmitting} disabled={!isDirty}>
            Save {title.toLowerCase()}
          </Button>
          {isDirty && !isSubmitting && (
            <Button
              variant="quiet"
              onClick={() => {
                form.reset()
                setProblem('')
              }}
            >
              Discard changes
            </Button>
          )}
          <p role="status" className="text-sm text-muted">
            {isDirty ? 'Not saved yet' : saved ? 'Saved. The site shows it now.' : ''}
          </p>
        </div>
      </Panel>
    </form>
  )
}
