import { ArrowRight } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { fill } from '../../../../backend/src/shared/fill'
import { MESSAGE_GROUPS, MESSAGES, WORD_GROUPS, wordProblem, WORDS, type Word, type WordGroup } from '../../../../backend/src/shared/words'
import { Button } from '../../components/ui/Button'
import { Input, Select } from '../../components/ui/Field'
import { ApiError } from '../../lib/api'
import type { AdminSettings } from '../../lib/types'
import { plural } from '../content/shared'
import { countSms } from '../people/sms'
import { findElsewhere, plain } from './findElsewhere'
import { MessageSample, useExamples, type MessageGroup } from './MessageSample'
import { SectionFrame, showFirstProblem, ViewOnSite } from './SectionFrame'
import type { SectionKey } from './sections'
import { useSectionSave } from './useSectionSave'
import { WordField } from './WordField'

/** Keys are handled as plain text here, because each catalogue has its own list of them. */
type Texts = Record<string, string>
type Name = 'words' | 'messages'

const CATALOGUES: Record<Name, { words: Record<string, Word>; groups: Record<string, WordGroup>; pick: string; find: string; example: string }> = {
  words: { words: WORDS, groups: WORD_GROUPS, pick: 'Page', find: 'Find a sentence', example: 'Type a few words of it' },
  messages: { words: MESSAGES, groups: MESSAGE_GROUPS, pick: 'Message', find: 'Find a sentence', example: 'Type a few words of it' },
}
const groupOf = (key: string) => key.split('.')[0]!

interface WordFormProps {
  name: Name
  title: string
  description: string
  settings: AdminSettings
  onDirty: (name: SectionKey, dirty: boolean) => void
  onSaved: (settings: AdminSettings) => void
  /** Opens another section, for a sentence that is kept there. */
  onOpen: (name: SectionKey) => void
}

/**
 * All the sentences of a catalogue, one page at a time or found by their words. The keys hold dots,
 * which the form library would read as nesting, so this form keeps its own values.
 */
export function WordForm({ name, title, description, settings, onDirty, onSaved, onOpen }: WordFormProps) {
  const { words, groups, pick, find, example } = CATALOGUES[name]
  const saved = settings[name] as Texts
  const [stored, setStored] = useState(saved)
  const [draft, setDraft] = useState(saved)
  const [refused, setRefused] = useState<Texts>({})
  const [attempts, setAttempts] = useState(0)
  const [group, setGroup] = useState(Object.keys(groups)[0]!)
  // The matches are kept from when the search was typed, so a field does not vanish while it is being changed.
  const [search, setSearch] = useState<{ text: string; keys: string[] }>({ text: '', keys: [] })
  const element = useRef<HTMLFormElement>(null)
  const sent = useRef<Texts>({})

  const unsaved = useMemo(() => new Set(Object.keys(words).filter((key) => draft[key] !== stored[key])), [words, draft, stored])
  const dirty = unsaved.size > 0
  const load = useCallback((next: Texts) => {
    setStored(next)
    setDraft(next)
    setRefused({})
  }, [])

  const section = useSectionSave({
    name,
    value: settings[name],
    dirty,
    load: load as never,
    adopt: (next) => {
      setStored(next)
      setDraft((now) => Object.fromEntries(Object.entries(next).map(([key, text]) => [key, now[key] === sent.current[key] ? text : now[key]!])))
    },
    explain: (error) => {
      if (!(error instanceof ApiError)) return 'Something went wrong. Please try again.'
      setRefused(error.fields)
      showProblem(Object.keys(error.fields))
      return error.message
    },
    onSaved,
  })

  useEffect(() => onDirty(name, dirty), [name, dirty, onDirty])
  useEffect(() => showFirstProblem(element.current), [attempts])

  /** The fields with a problem may be on a page that is not open. */
  const showProblem = (keys: string[]) => {
    const [first] = Object.keys(words).filter((key) => keys.includes(key))
    if (!first) return
    if (search.text ? !search.keys.includes(first) : groupOf(first) !== group) {
      setSearch({ text: '', keys: [] })
      setGroup(groupOf(first))
    }
    setAttempts((count) => count + 1)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (section.saving || !dirty) return
    const wrong = Object.keys(words).filter((key) => wordProblem(words[key]!, draft[key]!))
    if (wrong.length) {
      section.setProblem(wrong.length === 1 ? 'One sentence needs another look. It is marked above.' : `${wrong.length} sentences need another look. They are marked above.`)
      return showProblem(wrong)
    }
    setRefused({})
    sent.current = draft
    void section.save(draft as never)
  }

  const change = (key: string, text: string) => {
    setDraft((all) => ({ ...all, [key]: text }))
    section.setProblem('')
    if (refused[key]) setRefused(({ [key]: _done, ...rest }) => rest)
  }

  const look = (text: string) => {
    const wanted = plain(text).trim()
    const matches = (key: string) => [draft[key]!, words[key]!.value, words[key]!.label].some((each) => plain(each).includes(wanted))
    setSearch({ text, keys: wanted ? Object.keys(words).filter(matches) : [] })
  }

  const examples = useExamples()
  const field = (key: string) => {
    const word = words[key]!
    const text = draft[key]!
    const problem = wordProblem(word, text)
    // An empty field may be on its way to a new sentence, so that is only pointed out on saving.
    const shown = refused[key] ?? (text.trim() || attempts ? problem : undefined)
    return (
      <WordField key={key} word={word} value={text} onChange={(next) => change(key, next)} error={shown}>
        {key.endsWith('.sms') && !shown && <SmsLength message={fill(text, examples)} />}
      </WordField>
    )
  }

  const searching = search.text.trim() !== ''
  const keysOf = (each: string) => Object.keys(words).filter((key) => groupOf(key) === each)
  const { title: groupTitle, path, note } = groups[group]!

  return (
    <SectionFrame
      ref={element}
      title={title}
      description={description}
      dirty={dirty}
      busy={section.saving}
      saved={section.saved}
      problem={section.problem}
      conflict={section.conflict}
      onSubmit={submit}
      onDiscard={() => {
        setDraft(stored)
        setRefused({})
        section.setProblem('')
      }}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <Input
          type="search"
          label={find}
          placeholder={example}
          className="[&::-webkit-search-cancel-button]:grayscale"
          value={search.text}
          onChange={(event) => look(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
        />
        <Select
          label={pick}
          value={searching ? '' : group}
          onChange={(event) => {
            setGroup(event.target.value)
            setSearch({ text: '', keys: [] })
          }}
        >
          {searching && <option value="">Search results</option>}
          {Object.entries(groups).map(([each, { title: name }]) => (
            <option key={each} value={each}>
              {name}
              {keysOf(each).some((key) => unsaved.has(key)) ? ' (not saved)' : ''}
            </option>
          ))}
        </Select>
      </div>

      {searching ? (
        <>
          <p role="status" className="text-sm text-muted">
            {search.keys.length ? `${plural(search.keys.length, 'sentence')} found` : 'Nothing found here'}
          </p>
          {Object.entries(groups).map(([each, { title, path: where }]) => {
            const found = search.keys.filter((key) => groupOf(key) === each)
            return (
              found.length > 0 && (
                <section key={each} aria-label={title} className="flex flex-col gap-5 border-t pt-5">
                  <GroupHead title={title} path={where} />
                  <div className={fields}>{found.map(field)}</div>
                </section>
              )
            )
          })}
          {name === 'words' && <Elsewhere settings={settings} search={search.text} onOpen={onOpen} />}
        </>
      ) : (
        <section aria-label={groupTitle} className="border-t pt-5">
          <GroupHead title={groupTitle} path={path} note={note} />
          <div className={`mt-5 grid items-start gap-x-10 gap-y-8 ${name === 'messages' ? 'xl:grid-cols-[minmax(0,1fr)_20rem]' : ''}`}>
            <div className={`${fields} ${name === 'words' ? 'md:grid-cols-2' : ''}`}>{keysOf(group).map(field)}</div>
            {name === 'messages' && (
              <div className="min-w-0 max-w-md xl:sticky xl:top-22">
                <MessageSample group={group as MessageGroup} messages={draft as AdminSettings['messages']} />
              </div>
            )}
          </div>
        </section>
      )}
    </SectionFrame>
  )
}

const fields = 'grid min-w-0 items-start gap-x-6 gap-y-6'

function GroupHead({ title, path, note }: WordGroup) {
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-6">
        <h3 className="text-2xl">{title}</h3>
        {path && <ViewOnSite path={path} />}
      </div>
      {note && <p className="mt-1 max-w-[60ch] text-sm text-muted">{note}</p>}
    </div>
  )
}

function SmsLength({ message }: { message: string }) {
  const { length, segments, special } = countSms(message)
  return (
    <p className="mt-1.5 text-sm text-muted">
      {length} characters with the example details, sent as {plural(segments, 'text')}. Real names and titles can make it longer.
      {special.length > 0 && ` ${special.join(' ')} ${special.length === 1 ? 'is a special character' : 'are special characters'}, so each text holds 70 characters instead of 160.`}
    </p>
  )
}

/** The sentence may belong to a section of its own, or to something under Content. */
function Elsewhere({ settings, search, onOpen }: { settings: AdminSettings; search: string; onOpen: (name: SectionKey) => void }) {
  const found = findElsewhere(settings, search)
  return (
    <section aria-label="In other places" className="border-t pt-5">
      <h3 className="text-2xl">In other places</h3>
      {found.length > 0 && (
        <ul className="mt-2 divide-y divide-line">
          {found.map(({ section, text }) => (
            <li key={section.name} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2">
              <p className="min-w-0 flex-1 basis-60 text-sm">“{text}”</p>
              <Button variant="quiet" className="-mr-3" onClick={() => onOpen(section.name)}>
                Open {section.title}
                <ArrowRight size={15} aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-sm text-muted">
        The words of a single programme, publication, library item or page are in{' '}
        <Link to={`/admin/content?q=${encodeURIComponent(search.trim())}`} className="font-medium text-ink underline decoration-muted/60 underline-offset-4 hover:decoration-accent">
          Content
        </Link>
        .
      </p>
    </section>
  )
}
