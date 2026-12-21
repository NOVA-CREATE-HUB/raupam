import { ChevronDown, Eye, EyeOff, TriangleAlert } from 'lucide-react'
import { useId, useState, type InputHTMLAttributes, type ComponentPropsWithRef, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { Dropdown } from './Dropdown'

interface Common {
  label: string
  hint?: ReactNode
  error?: string
}

const control =
  'w-full border border-muted/60 bg-surface px-4 py-3 text-base text-ink transition-colors placeholder:text-muted hover:border-ink focus:border-ink aria-invalid:border-accent in-[.cms]:rounded-md'

function Wrapper({ id, label, hint, error, children }: Common & { id: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-note`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-note`} className="flex gap-2 text-sm font-medium">
          <TriangleAlert size={16} strokeWidth={2} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
          {error}
        </p>
      )}
    </div>
  )
}

const describedBy = (id: string, { hint, error }: Common) => (hint || error ? `${id}-note` : undefined)

export function Input({ label, hint, error, className = '', ...rest }: Common & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  const common = { label, hint, error }
  return (
    <Wrapper id={id} {...common}>
      <input id={id} aria-invalid={Boolean(error)} aria-describedby={describedBy(id, common)} className={`${control} ${className}`} {...rest} />
    </Wrapper>
  )
}

/** An Input whose text can be shown, so a long password can be checked before it is sent. */
export function PasswordInput({ label, hint, error, className = '', ...rest }: Common & Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const id = useId()
  const [shown, setShown] = useState(false)
  const common = { label, hint, error }
  return (
    <Wrapper id={id} {...common}>
      <div className="relative">
        <input
          id={id}
          type={shown ? 'text' : 'password'}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy(id, common)}
          className={`${control} pr-14 ${className}`}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setShown(!shown)}
          aria-label={shown ? 'Hide password' : 'Show password'}
          className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted transition-colors hover:text-ink"
        >
          {shown ? <EyeOff size={18} strokeWidth={1.5} /> : <Eye size={18} strokeWidth={1.5} />}
        </button>
      </div>
    </Wrapper>
  )
}

export function Textarea({ label, hint, error, className = '', ...rest }: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  const common = { label, hint, error }
  return (
    <Wrapper id={id} {...common}>
      <textarea id={id} rows={5} aria-invalid={Boolean(error)} aria-describedby={describedBy(id, common)} className={`${control} ${className}`} {...rest} />
    </Wrapper>
  )
}

export function Select({ label, hint, error, className = '', children, ...rest }: Common & ComponentPropsWithRef<'select'>) {
  const id = useId()
  const common = { label, hint, error }
  return (
    <Wrapper id={id} {...common}>
      <div className="relative">
        <Dropdown id={id} aria-invalid={Boolean(error)} aria-describedby={describedBy(id, common)} className={`${control} pr-11 ${className}`} {...rest}>
          {children}
        </Dropdown>
        <ChevronDown size={17} strokeWidth={1.75} aria-hidden="true" className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-muted" />
      </div>
    </Wrapper>
  )
}

export function Switch({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean }) {
  const id = useId()
  return (
    <div className="flex items-start justify-between gap-6">
      <div>
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
        {hint && <p id={`${id}-note`} className="text-sm text-muted">{hint}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={hint ? `${id}-note` : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="group relative h-11 w-14 shrink-0 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span className="absolute inset-x-0 top-2 h-7 border border-ink transition-colors group-aria-checked:bg-ink in-[.cms]:rounded-full in-[.cms]:border-muted in-[.cms]:group-aria-checked:border-ink" />
        <span className="absolute top-3.5 left-1.5 size-4 bg-ink transition-transform group-aria-checked:translate-x-7 group-aria-checked:bg-bg in-[.cms]:rounded-full" />
      </button>
    </div>
  )
}
