import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { Input, Select } from '../../components/ui/Field'
import { api, type ApiError } from '../../lib/api'
import { useToast } from '../../lib/toast'
import type { Category, Page, Tag } from '../../lib/types'
import { useApi } from '../../lib/useApi'
import { ErrorState, PageHeader, Panel, Skeleton } from '../ui'
import { plural, slugify } from './shared'

const KINDS = {
  category: { path: '/categories', title: 'Categories', about: 'The main subjects. Visitors can filter by them.', described: true },
  tag: { path: '/tags', title: 'Tags', about: 'Finer details that connect items across kinds.', described: false },
} as const
type Kind = keyof typeof KINDS
type AnyTerm = Tag & Partial<Pick<Category, 'description'>>

export default function TermsPage() {
  return (
    <>
      <PageHeader title="Categories and tags" description="How content is grouped. A change here shows everywhere at once." />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <TermList kind="category" />
        <TermList kind="tag" />
      </div>
    </>
  )
}

function TermList({ kind }: { kind: Kind }) {
  const { path, title, about } = KINDS[kind]
  const toast = useToast()
  const { data, error, loading, reload } = useApi<Page<AnyTerm>>(path)
  const [editing, setEditing] = useState<string>() // an id, or 'new'
  const [deleting, setDeleting] = useState<AnyTerm>()
  const list = useRef<HTMLDivElement>(null)

  // Puts keyboard users back on the button that opened the form.
  const opener = useRef('')
  function close(id: string) {
    opener.current = id
    setEditing(undefined)
  }
  useEffect(() => {
    if (editing || !opener.current) return
    list.current?.querySelector<HTMLElement>(`[data-edit="${opener.current}"]`)?.focus()
    opener.current = ''
  }, [editing])

  return (
    <Panel>
      <div ref={list}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-3xl">{title}</h2>
            <p className="mt-1 text-sm text-muted">{about}</p>
          </div>
          <Button variant="outline" className="shrink-0 px-4" data-edit="new" disabled={editing === 'new'} onClick={() => setEditing('new')}>
            <Plus size={16} aria-hidden />
            Add<span className="sr-only"> a {kind}</span>
          </Button>
        </div>

        <div className="mt-6">
          {editing === 'new' && (
            <TermForm
              kind={kind}
              onClose={() => close('new')}
              onSaved={({ name }) => {
                toast(`“${name}” added`)
                close('new')
                reload()
              }}
            />
          )}
          {error && <ErrorState error={error} retry={reload} />}
          {loading && <Skeleton rows={4} />}
          {data?.items.length === 0 && editing !== 'new' && <p className="border-t py-6 text-sm text-muted">None yet. Add the first {kind} to start grouping content.</p>}
          <ul>
            {data?.items.map((term) =>
              editing === term.id ? (
                <li key={term.id}>
                  <TermForm
                    kind={kind}
                    term={term}
                    onClose={() => close(term.id)}
                    onSaved={({ name }) => {
                      toast(`“${name}” saved`)
                      close(term.id)
                      reload()
                    }}
                  />
                </li>
              ) : (
                <li key={term.id} className="flex items-center gap-2 border-t py-2">
                  <div className="min-w-0 flex-1 py-1.5">
                    <p className="font-semibold break-words">{term.name}</p>
                    <p className="text-sm break-words text-muted">
                      {term.usage ? `Used by ${plural(term.usage, 'item')}` : 'Not used yet'}
                      {term.description && `. ${term.description}`}
                    </p>
                  </div>
                  <button type="button" data-edit={term.id} aria-label={`Edit ${term.name}`} onClick={() => setEditing(term.id)} className="grid size-11 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-bg hover:text-ink">
                    <Pencil size={17} />
                  </button>
                  <button type="button" aria-label={`Delete ${term.name}`} onClick={() => setDeleting(term)} className="-ml-2 grid size-11 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-bg hover:text-ink">
                    <Trash2 size={17} />
                  </button>
                </li>
              ),
            )}
          </ul>
        </div>
      </div>
      {deleting && data && (
        <DeleteDialog
          kind={kind}
          term={deleting}
          others={data.items.filter(({ id }) => id !== deleting.id)}
          onClose={() => setDeleting(undefined)}
          onDeleted={(message) => {
            setDeleting(undefined)
            toast(message)
            reload()
          }}
        />
      )}
    </Panel>
  )
}

function TermForm({ kind, term, onSaved, onClose }: { kind: Kind; term?: AnyTerm; onSaved: (term: AnyTerm) => void; onClose: () => void }) {
  const { path, described } = KINDS[kind]
  const [name, setName] = useState(term?.name ?? '')
  const [slug, setSlug] = useState(term?.slug)
  const [description, setDescription] = useState(term?.description ?? '')
  const [problems, setProblems] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return setProblems({ name: 'Give this a name' })
    setBusy(true)
    const body = { name: name.trim(), slug: slug || slugify(name), ...(described && { description: description.trim() }) }
    try {
      onSaved(term ? await api.put<AnyTerm>(`${path}/${term.id}`, body) : await api.post<AnyTerm>(path, body))
    } catch (failure) {
      const { status, message, fields } = failure as ApiError
      setProblems(Object.keys(fields).length ? fields : { name: status === 409 ? `There is already a ${kind} with this name or address` : message })
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      onKeyDown={(event) => event.key === 'Escape' && onClose()}
      className="mb-2 flex flex-col gap-4 rounded-lg bg-bg p-4"
      aria-label={term ? `Edit ${term.name}` : `New ${kind}`}
    >
      <Input label="Name" autoFocus maxLength={60} value={name} error={problems.name} onChange={(event) => setName(event.target.value)} />
      <Input
        label="Address"
        spellCheck={false}
        autoCapitalize="none"
        value={slug ?? slugify(name)}
        error={problems.slug}
        hint={term && slug !== term.slug ? 'Links people have shared to the old filter will stop working.' : 'Used in filter links'}
        onChange={(event) => setSlug(event.target.value.toLowerCase().replace(/\s+/g, '-'))}
      />
      {described && <Input label="Description (optional)" hint="For the team: the site does not show it." value={description} error={problems.description} onChange={(event) => setDescription(event.target.value)} />}
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="quiet" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" busy={busy}>
          {term ? 'Save' : `Add ${kind}`}
        </Button>
      </div>
    </form>
  )
}

interface DeleteProps {
  kind: Kind
  term: AnyTerm
  others: AnyTerm[]
  onClose: () => void
  onDeleted: (message: string) => void
}

function DeleteDialog({ kind, term, others, onClose, onDeleted }: DeleteProps) {
  const [target, setTarget] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const inUse = term.usage > 0
  const stuck = inUse && others.length === 0

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (inUse && !target) return setError(`Choose where ${term.usage === 1 ? 'it goes' : 'they go'}`)
    setBusy(true)
    try {
      await api.delete(`${KINDS[kind].path}/${term.id}${inUse ? `?reassign_to=${target}` : ''}`)
      const moved = others.find(({ id }) => id === target)
      onDeleted(moved ? `“${term.name}” deleted. ${plural(term.usage, 'item')} moved to “${moved.name}”.` : `“${term.name}” deleted`)
    } catch (failure) {
      setError((failure as ApiError).message)
      setBusy(false)
    }
  }

  return (
    <Dialog open onClose={onClose} title={`Delete “${term.name}”?`}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <p className="text-sm">
          {stuck
            ? `${plural(term.usage, 'item')} still use this, and there is no other ${kind} to move them to. Add one first.`
            : inUse
              ? `${term.usage === 1 ? 'One item uses' : `${term.usage} items use`} this. Choose the ${kind} to use instead. No content is deleted.`
              : 'Nothing uses it, so no content is affected. This cannot be undone.'}
        </p>
        {inUse && !stuck && (
          <Select
            label={`Move ${term.usage === 1 ? 'it' : 'them'} to`}
            value={target}
            error={error}
            onChange={(event) => {
              setTarget(event.target.value)
              setError('')
            }}
          >
            <option value="">Choose a {kind}</option>
            {others.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
        )}
        {error && !inUse && (
          <p role="alert" className="border-l border-accent pl-3 text-sm font-medium">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="outline" onClick={onClose}>
            {stuck ? 'Close' : 'Cancel'}
          </Button>
          {!stuck && (
            <Button type="submit" busy={busy}>
              {inUse ? 'Move and delete' : 'Delete'}
            </Button>
          )}
        </div>
      </form>
    </Dialog>
  )
}
