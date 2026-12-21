import { useCallback, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Select } from '../../components/ui/Field'
import { useSettings } from '../../lib/settings'
import type { AdminSettings } from '../../lib/types'
import { useApi } from '../../lib/useApi'
import { useUnsavedGuard } from '../content/editor/useUnsavedGuard'
import { ConfirmDialog, ErrorState, PageHeader, Skeleton } from '../ui'
import { BrandFields, HeroFields, HomeSectionsFields, NavigationFields, NoticeFields } from './lookFields'
import { NotificationFields, SeoFields } from './reachFields'
import { SectionForm, type FormOf, type SectionKey } from './SectionForm'
import { ContactFields, JoinFields, SocialFields, StoryFields } from './wordFields'

interface Section<K extends SectionKey> {
  name: K
  title: string
  description: string
  sitePath?: string
  fields: (form: FormOf<K>) => ReactNode
}
/** Checks each entry against its own section, then lets them share one list. */
const section = <K extends SectionKey>(entry: Section<K>) => entry as unknown as Section<SectionKey>

const SECTIONS = [
  section({ name: 'brand', title: 'Brand', description: 'The name, logo and look people see on every page.', sitePath: '/', fields: (form) => <BrandFields form={form} /> }),
  section({ name: 'hero', title: 'Home opening', description: 'The first thing people see on the home page.', sitePath: '/', fields: (form) => <HeroFields form={form} /> }),
  section({ name: 'sections', title: 'Home sections', description: 'Switch off a part of the home page to hide it. Nothing is deleted.', sitePath: '/', fields: (form) => <HomeSectionsFields form={form} /> }),
  section({ name: 'story', title: 'Story and leadership', description: 'The story page: who you are, what you are for, and who leads.', sitePath: '/story', fields: (form) => <StoryFields form={form} /> }),
  section({ name: 'navigation', title: 'Navigation', description: 'The menu at the top of every page, in this order.', sitePath: '/', fields: (form) => <NavigationFields form={form} /> }),
  section({ name: 'join', title: 'Join form', description: 'The words around the form, and what people can write about.', sitePath: '/join', fields: (form) => <JoinFields form={form} /> }),
  section({ name: 'contact', title: 'Contact details', description: 'Shown on the join page and in the footer. Anything left empty stays hidden.', sitePath: '/join', fields: (form) => <ContactFields form={form} /> }),
  section({ name: 'social', title: 'Social links', description: 'Links to your accounts, shown in the footer.', sitePath: '/', fields: (form) => <SocialFields form={form} /> }),
  section({ name: 'seo', title: 'Search and sharing', description: 'What search engines and messaging apps show for each page.', sitePath: '/', fields: (form) => <SeoFields form={form} /> }),
  section({ name: 'notice', title: 'Sample notice', description: 'Tells visitors that some entries are samples. Switch it off once the real content is in.', sitePath: '/', fields: (form) => <NoticeFields form={form} /> }),
  section({ name: 'notifications', title: 'Notifications', description: 'Which emails and texts the site sends by itself.', fields: (form) => <NotificationFields form={form} /> }),
]

export default function SettingsPage() {
  const { replaceSettings } = useSettings()
  const { data, error, reload, setData } = useApi<AdminSettings>('/admin/settings')
  const [params, setParams] = useSearchParams()
  const [shown, setShown] = useState(params.get('section'))
  const current = SECTIONS.find(({ name }) => name === shown) ?? SECTIONS[0]!
  // A section stays on the page once opened, so its unsaved changes survive a look at another one.
  const [visited, setVisited] = useState<ReadonlySet<SectionKey>>(new Set())
  const [dirty, setDirty] = useState<ReadonlySet<SectionKey>>(new Set())
  const guard = useUnsavedGuard(dirty.size > 0)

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
      const { notifications: _private, ...open } = saved
      replaceSettings(open)
    },
    [setData, replaceSettings],
  )

  if (!visited.has(current.name)) setVisited(new Set(visited).add(current.name))
  const open = (name: string) => {
    setShown(name)
    // The guard treats every address change as leaving, so the address waits while work is unsaved.
    if (!dirty.size) setParams({ section: name }, { replace: true })
    window.scrollTo(0, 0)
  }
  const unsaved = SECTIONS.filter(({ name }) => dirty.has(name)).map(({ title }) => title)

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
              {SECTIONS.map(({ name, title }) => (
                <option key={name} value={name}>
                  {title}
                  {dirty.has(name) ? ' (not saved)' : ''}
                </option>
              ))}
            </Select>
          </div>
          <nav aria-label="Settings sections" className="sticky top-24 hidden lg:block">
            <ul className="-ml-3">
              {SECTIONS.map(({ name, title }) => (
                <li key={name}>
                  <button
                    type="button"
                    onClick={() => open(name)}
                    aria-current={name === current.name || undefined}
                    className="flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-3 text-left text-sm text-muted hover:text-ink aria-[current]:bg-line/70 aria-[current]:font-semibold aria-[current]:text-ink"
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
          </nav>
          <div className="min-w-0 max-w-4xl">
            {SECTIONS.filter(({ name }) => visited.has(name)).map(({ name, title, description, sitePath, fields }) => (
              <div key={name} hidden={name !== current.name}>
                <SectionForm name={name} title={title} description={description} sitePath={sitePath} value={data[name]} onDirty={onDirty} onSaved={onSaved}>
                  {fields}
                </SectionForm>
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
