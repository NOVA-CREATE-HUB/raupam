import { Plus } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { maxLength, type Word } from '../../../../backend/src/shared/words'
import { Input, Textarea } from '../../components/ui/Field'
import { LinkField } from '../ui/LinkField'

interface WordFieldProps {
  word: Word
  value: string
  onChange: (value: string) => void
  error?: string
  /** More to say under the field, such as the length of an SMS. */
  children?: ReactNode
}

const small = 'inline-flex min-h-11 items-center gap-1 text-sm font-medium'

/** One sentence of the site, with a way back to the original and the names that can be put in it. */
export function WordField({ word, value, onChange, error, children }: WordFieldProps) {
  const row = useRef<HTMLDivElement>(null)
  const most = maxLength(word)
  const changed = value !== word.value
  const near = value.length > most * 0.8 && `${value.length} of ${most} characters.`
  const hint = [word.hint, word.optional && (value ? 'Leave empty to leave it out.' : 'Empty, so it is left out.'), near].filter(Boolean).join(' ')

  const insert = (name: string) => {
    const field = row.current!.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea')!
    const from = field.selectionStart ?? value.length
    const text = `{${name}}`
    onChange(value.slice(0, from) + text + value.slice(field.selectionEnd ?? from))
    requestAnimationFrame(() => {
      field.focus()
      field.setSelectionRange(from + text.length, from + text.length)
    })
  }

  const common = { label: word.label, value, hint: hint || undefined, error }
  return (
    <div ref={row} className={word.long ? 'col-span-full' : ''}>
      {word.link ? (
        <LinkField {...common} hides onChange={onChange} />
      ) : word.long ? (
        <Textarea {...common} rows={2} className="field-sizing-content" onChange={(event) => onChange(event.target.value)} />
      ) : (
        <Input {...common} onChange={(event) => onChange(event.target.value)} />
      )}
      {children}
      {(word.vars || changed) && (
        <div className="mt-1 flex flex-wrap items-center gap-x-5">
          {word.vars?.map((name) => (
            <button key={name} type="button" onClick={() => insert(name)} aria-label={`Insert {${name}} in “${word.label}”`} className={`${small} group`}>
              <span className="inline-flex items-center gap-1 rounded-sm bg-neutral-fill px-2 py-1 text-neutral group-hover:bg-ink group-hover:text-bg">
                <Plus size={13} strokeWidth={2} aria-hidden="true" />
                {`{${name}}`}
              </span>
            </button>
          ))}
          {changed && (
            <p className="flex min-w-0 flex-1 basis-60 flex-wrap items-center gap-x-4 text-sm text-muted">
              <span className="line-clamp-2 min-w-0">Original: “{word.value}”</span>
              <button type="button" onClick={() => onChange(word.value)} aria-label={`Use the original for “${word.label}”`} className={`${small} shrink-0 text-ink underline decoration-muted/60 underline-offset-4 hover:decoration-accent`}>
                Use the original
              </button>
            </p>
          )}
        </div>
      )}
    </div>
  )
}
