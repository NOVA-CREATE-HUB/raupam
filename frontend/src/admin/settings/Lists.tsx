import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react'
import type { InputHTMLAttributes, MouseEvent, ReactNode } from 'react'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Field'

const tool = 'grid size-11 shrink-0 place-items-center rounded-md text-muted hover:bg-line hover:text-ink disabled:opacity-30'

interface RowToolsProps {
  /** What the row is, for people using a screen reader: "Story link". */
  name: string
  index: number
  count: number
  onMove: (from: number, to: number) => void
  /** Left out for rows that always stay in the list. */
  onRemove?: () => void
  className?: string
}

export function RowTools({ name, index, count, onMove, onRemove, className = '' }: RowToolsProps) {
  const move = (to: number) => (event: MouseEvent<HTMLButtonElement>) => {
    const button = event.currentTarget
    onMove(index, to)
    // Moving the row takes the focus off its button, and the button switches off at either end of the list.
    requestAnimationFrame(() => {
      const next = button.disabled ? button.parentElement?.querySelector<HTMLElement>('button:enabled') : button
      next?.focus({ preventScroll: true })
    })
  }
  return (
    <div className={`flex ${className}`}>
      <button type="button" className={tool} disabled={index === 0} onClick={move(index - 1)} aria-label={`Move ${name} up`}>
        <ArrowUp size={17} />
      </button>
      <button type="button" className={tool} disabled={index === count - 1} onClick={move(index + 1)} aria-label={`Move ${name} down`}>
        <ArrowDown size={17} />
      </button>
      {onRemove && (
        <button type="button" className={tool} onClick={onRemove} aria-label={`Remove ${name}`}>
          <X size={17} />
        </button>
      )}
    </div>
  )
}

export function AddButton({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <Button variant="outline" className="self-start" onClick={onClick} disabled={disabled}>
      <Plus size={16} />
      {children}
    </Button>
  )
}

/** A titled group of fields inside a section. */
export function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4 border-t pt-6">
      <legend className="float-left font-display text-2xl leading-tight font-medium">{title}</legend>
      {hint && <p className="clear-both -mt-2 max-w-[60ch] text-sm text-muted">{hint}</p>}
      <div className="clear-both flex flex-col gap-4">{children}</div>
    </fieldset>
  )
}

interface TextListProps {
  /** One entry: "Category", "Email address". */
  label: string
  addLabel: string
  values: string[]
  onChange: (values: string[]) => void
  /** Problems by position, plus one about the list itself. */
  errors?: { root?: { message?: string }; message?: string } & ({ message?: string } | undefined)[]
  max: number
  ordered?: boolean
  input?: InputHTMLAttributes<HTMLInputElement>
}

export function TextList({ label, addLabel, values, onChange, errors, max, ordered = false, input }: TextListProps) {
  const move = (from: number, to: number) => {
    const next = [...values]
    next.splice(to, 0, ...next.splice(from, 1))
    onChange(next)
  }
  const remove = (index: number) => onChange(values.filter((_, i) => i !== index))
  const problem = errors?.root?.message ?? errors?.message
  return (
    <div className="flex flex-col gap-3">
      {values.map((value, i) => (
        <div key={i} className="flex items-start gap-1">
          <div className="min-w-0 flex-1">
            <Input
              label={`${label} ${i + 1}`}
              value={value}
              onChange={(event) => onChange(values.map((each, at) => (at === i ? event.target.value : each)))}
              error={errors?.[i]?.message}
              {...input}
            />
          </div>
          <div className="mt-7.5">
            {ordered ? (
              <RowTools name={value || `${label.toLowerCase()} ${i + 1}`} index={i} count={values.length} onMove={move} onRemove={() => remove(i)} />
            ) : (
              <button type="button" className={tool} onClick={() => remove(i)} aria-label={`Remove ${value || `${label.toLowerCase()} ${i + 1}`}`}>
                <X size={17} />
              </button>
            )}
          </div>
        </div>
      ))}
      {problem && <p className="border-l border-accent pl-3 text-sm font-medium">{problem}</p>}
      {values.length < max && <AddButton onClick={() => onChange([...values, ''])}>{addLabel}</AddButton>}
    </div>
  )
}
