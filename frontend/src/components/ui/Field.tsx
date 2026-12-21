import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'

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
        <p id={`${id}-note`} className="border-l border-accent pl-3 text-sm font-medium">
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

export function Textarea({ label, hint, error, className = '', ...rest }: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  const common = { label, hint, error }
  return (
    <Wrapper id={id} {...common}>
      <textarea id={id} rows={5} aria-invalid={Boolean(error)} aria-describedby={describedBy(id, common)} className={`${control} ${className}`} {...rest} />
    </Wrapper>
  )
}

export function Select({ label, hint, error, className = '', children, ...rest }: Common & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId()
  const common = { label, hint, error }
  return (
    <Wrapper id={id} {...common}>
      <select id={id} aria-invalid={Boolean(error)} aria-describedby={describedBy(id, common)} className={`${control} ${className}`} {...rest}>
        {children}
      </select>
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
        className="group relative h-11 w-14 shrink-0"
      >
        <span className="absolute inset-x-0 top-2 h-7 border border-ink transition-colors group-aria-checked:bg-ink" />
        <span className="absolute top-3.5 left-1.5 size-4 bg-ink transition-transform group-aria-checked:translate-x-7 group-aria-checked:bg-bg" />
      </button>
    </div>
  )
}
