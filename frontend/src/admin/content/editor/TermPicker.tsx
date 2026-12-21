import { Plus } from 'lucide-react'
import { useId, useState } from 'react'
import { api, type ApiError } from '../../../lib/api'
import type { Page, Term } from '../../../lib/types'
import { useApi } from '../../../lib/useApi'
import { slugify } from '../shared'

interface Props {
  label: string
  path: '/categories' | '/tags'
  /** One of them, for messages: "category" */
  one: string
  value: Term[]
  onChange: (terms: Term[]) => void
  canCreate: boolean
  error?: string
}

/** Choose several, by ticking. The box narrows the list and, for administrators, adds a new one. */
export function TermPicker({ label, path, one, value, onChange, canCreate, error }: Props) {
  const noteId = useId()
  const { data, error: loadError, reload } = useApi<Page<Term>>(path)
  const [text, setText] = useState('')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  const isChosen = (term: Term) => value.some(({ id }) => id === term.id)
  const wanted = text.trim().toLowerCase()
  const all = [...value, ...(data?.items ?? []).filter((term) => !isChosen(term))].sort((a, b) => a.name.localeCompare(b.name))
  const shown = all.filter(({ name }) => name.toLowerCase().includes(wanted))
  const exact = all.find(({ name }) => name.toLowerCase() === wanted)
  const toggle = ({ id, name, slug }: Term) => onChange(isChosen({ id, name, slug }) ? value.filter((term) => term.id !== id) : [...value, { id, name, slug }])

  async function create() {
    if (!slugify(text)) return setProblem('This name has no letters a to z. Add it under Categories and tags, where you can type its address.')
    setBusy(true)
    setProblem('')
    try {
      const { id, name, slug } = await api.post<Term>(path, { name: text.trim() })
      onChange([...value, { id, name, slug }])
      setText('')
      reload()
    } catch (failure) {
      setProblem((failure as ApiError).message)
    } finally {
      setBusy(false)
    }
  }

  function onEnter() {
    const match = exact ?? (shown.length === 1 ? shown[0] : undefined)
    if (match) {
      if (!isChosen(match)) toggle(match)
      setText('')
    } else if (canCreate && wanted) void create()
  }

  const message = problem || error || loadError?.message
  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-semibold">{label}</legend>
      {(canCreate || all.length > 8) && (
        <input
          type="text"
          value={text}
          aria-label={canCreate ? `Find or add a ${one}` : `Find a ${one}`}
          aria-describedby={message ? noteId : undefined}
          placeholder={canCreate ? 'Find or add' : 'Find'}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            onEnter()
          }}
          className="mt-2 min-h-11 w-full rounded-md bg-bg px-3 text-sm placeholder:text-muted"
        />
      )}
      <div className="mt-3 flex max-h-52 flex-wrap gap-2 overflow-y-auto p-0.5">
        {shown.map((term) => (
          <label
            key={term.id}
            className="inline-flex min-h-11 cursor-pointer items-center rounded-md bg-bg px-3 text-sm transition-colors hover:bg-line has-checked:bg-ink has-checked:text-bg has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-accent has-disabled:cursor-default md:min-h-9"
          >
            <input type="checkbox" className="sr-only" checked={isChosen(term)} onChange={() => toggle(term)} />
            {term.name}
          </label>
        ))}
        {canCreate && wanted && !exact && (
          <button type="button" disabled={busy} onClick={create} className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-sm font-semibold hover:bg-line md:min-h-9">
            <Plus size={15} aria-hidden />
            Add “{text.trim()}”
          </button>
        )}
      </div>
      {data && all.length === 0 && !wanted && <p className="text-sm text-muted">{canCreate ? 'None yet. Type a name to add one.' : 'None yet. An administrator can add some.'}</p>}
      {message && (
        <p id={noteId} role="alert" className="mt-2 border-l border-accent pl-3 text-sm font-medium">
          {message}
        </p>
      )}
    </fieldset>
  )
}
