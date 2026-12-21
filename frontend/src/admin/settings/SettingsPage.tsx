import { useCallback, useEffect, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { Select } from '../../components/ui/Field'
import { useSettings } from '../../lib/settings'
import type { AdminSettings } from '../../lib/types'
import { useApi } from '../../lib/useApi'
import { useUnsavedGuard } from '../content/editor/useUnsavedGuard'
import { ConfirmDialog, ErrorState, PageHeader, Skeleton } from '../ui'
import { SectionForm } from './SectionForm'
import { GROUPS, SECTIONS, type Section, type SectionKey } from './sections'
import { WordForm } from './WordForm'

export default function SettingsPage() {
  const { replaceSettings } = useSettings()
  const { data, error, reload, setData } = useApi<AdminSettings>('/admin/settings')
  const [params, setParams] = useSearchParams()
  const asked = params.get('section')
  const [shown, setShown] = useState(asked)
  // The menu's own link to Settings, and the back button, change the address without a new page.
  const { key } = useLocation()
  useEffect(() => setShown(asked), [asked, key])
  const current = SECTIONS.find(({ name }) => name === shown) ?? SECTIONS[0]!
  // A section stays on the page once opened, so its unsaved changes survive a look at another one.
  const [visited, setVisited] = useState<ReadonlySet<SectionKey>>(new Set())
  const [dirty, setDirty] = useState<ReadonlySet<SectionKey>>(new Set())
  const guard = useUnsavedGuard(dirty.size > 0, { sameQuery: false })

  const onDirty = useCallback((name: SectionKey, isDirty: boolean) => {
    setDirty((all) => {
      if (all.has(name) === isDirty) return all
      const next = new Set(all)
      if (isDirty) next.add(name)
      else next.delete(name)
      return next
    })
  }, [])
  const onSaved = useCallback(
    (saved: AdminSettings) => {
      setData(() => saved)
      const { notifications: _addresses, messages: _messages, ...open } = saved
      replaceSettings(open)
    },
    [setData, replaceSettings],
  )

  if (!visited.has(current.name)) setVisited(new Set(visited).add(current.name))
  const open = (name: string) => {
    setShown(name)
    // While something is unsaved the guard keeps a copy of this entry in the history, so it changes the address itself.
    if (dirty.size) guard.rewrite(`${window.location.pathname}?section=${name}`)
    else setParams({ section: name }, { replace: true })
    window.scrollTo(0, 0)
  }
  const unsaved = SECTIONS.filter(({ name }) => dirty.has(name)).map(({ title }) => title)

  const form = (data: AdminSettings, section: Section) =>
    'fields' in section ? (
      <SectionForm {...section} value={data[section.name]} onDirty={onDirty} onSaved={onSaved}>
        {section.fields}
      </SectionForm>
    ) : (
      <WordForm {...section} settings={data} onDirty={onDirty} onSaved={onSaved} onOpen={open} />
    )

  return (
    <>
      <PageHeader title="Settings" description="Everything on the site that is not a piece of content. Each section is saved on its own and shows at once." />
      {error ? (
        <ErrorState error={error} retry={reload} />
      ) : !data ? (
        <Skeleton rows={7} />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10">
          <div className="lg:hidden">
            <Select label="Section" value={current.name} onChange={(event) => open(event.target.value)}>
              {GROUPS.map(({ heading, sections }) => (
                <optgroup key={heading} label={heading}>
                  {sections.map(({ name, title }) => (
                    <option key={name} value={name}>
                      {title}
                      {dirty.has(name) ? ' (not saved)' : ''}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </div>
          <nav aria-label="Settings sections" className="sticky top-22 -ml-3 hidden max-h-[calc(100dvh-7rem)] overflow-y-auto overscroll-contain lg:block">
            {GROUPS.map(({ heading, sections }) => (
              <div key={heading} className="mb-4 last:mb-0">
                <p id={`settings-${heading.replaceAll(' ', '-')}`} className="px-3 pb-1 text-xs font-medium text-muted">
                  {heading}
                </p>
                <ul aria-labelledby={`settings-${heading.replaceAll(' ', '-')}`}>
                  {sections.map(({ name, title }) => (
                    <li key={name}>
                      <button
                        type="button"
                        onClick={() => open(name)}
                        aria-current={name === current.name || undefined}
                        className="flex min-h-9 w-full items-center justify-between gap-2 rounded-md px-3 text-left text-sm text-muted -outline-offset-2 hover:text-ink aria-[current]:bg-line/70 aria-[current]:font-semibold aria-[current]:text-ink pointer-coarse:min-h-11"
                      >
                        {title}
                        {dirty.has(name) && (
                          <span className="size-2 shrink-0 rounded-full bg-accent">
                            <span className="sr-only">Not saved</span>
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
          <div className="min-w-0 max-w-4xl">
            {SECTIONS.filter(({ name }) => visited.has(name)).map((section) => (
              <div key={section.name} hidden={section.name !== current.name}>
                {form(data, section)}
              </div>
            ))}
          </div>
        </div>
      )}

      <ConfirmDialog open={guard.pending} title="Leave without saving?" confirmLabel="Leave and lose changes" onConfirm={guard.leave} onClose={guard.stay}>
        <p>You have changes that are not saved in: {unsaved.join(', ')}.</p>
      </ConfirmDialog>
    </>
  )
}
