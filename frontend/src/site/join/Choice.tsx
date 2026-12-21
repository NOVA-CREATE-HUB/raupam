import { Check, TriangleAlert } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import type { UseFormRegisterReturn } from 'react-hook-form'

/** The problem with a group of boxes or a single box. Its id is what the controls point to. */
export function Problem({ id, children }: { id: string; children?: string }) {
  if (!children) return null
  return (
    <p id={id} className="mt-2 flex gap-2 text-sm font-medium">
      <TriangleAlert size={16} strokeWidth={2} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
      {children}
    </p>
  )
}

/** A tick box with its words beside it. The whole row can be clicked. */
export function BoxRow({ children, box, strong }: { children: ReactNode; box: ReactNode; strong?: boolean }) {
  return (
    <label className={`flex min-h-11 cursor-pointer items-start gap-3 py-2.5 ${strong ? 'text-base' : 'text-sm'}`}>
      <span className="pt-0.5">{box}</span>
      <span className="min-w-0">{children}</span>
    </label>
  )
}

interface TilesProps {
  legend: string
  options: Record<string, string>
  /** What react-hook-form registers. Several may be chosen when `many` is set. */
  field: UseFormRegisterReturn
  many?: boolean
  error?: string
  hint?: string
  /** The id of a longer note that goes with the question. */
  note?: string
  className?: string
}

/** The main question of a pathway, as large buttons. What is chosen fills with the pathway's own colour. */
export function Tiles({ legend, options, field, many, error, hint, note, className = 'sm:grid-cols-3' }: TilesProps) {
  const id = useId()
  const described = [note, error ? `${id}-error` : hint && `${id}-hint`].filter(Boolean).join(' ') || undefined
  return (
    <fieldset aria-describedby={described}>
      <legend className="text-sm font-semibold">{legend}</legend>
      <div className={`mt-3 grid gap-3 ${className}`}>
        {Object.entries(options).map(([value, label]) => (
          <label
            key={value}
            className={`group flex min-h-16 cursor-pointer items-center justify-between gap-2 border bg-surface px-3 py-3 font-semibold lg:max-xl:text-sm xl:gap-3 xl:px-4 transition-colors duration-300 hover:border-ink has-checked:border-[var(--tone)] has-checked:bg-[var(--tone)] has-checked:text-[var(--on-tone)] has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-accent forced-colors:has-checked:border-4 ${error ? 'border-accent' : 'border-muted'}`}
          >
            <input type={many ? 'checkbox' : 'radio'} value={value} aria-invalid={Boolean(error)} className="sr-only" {...field} />
            <span className="min-w-0">{label}</span>
            <Check size={20} strokeWidth={2.5} aria-hidden="true" className="shrink-0 scale-50 opacity-0 transition duration-300 group-has-checked:scale-100 group-has-checked:opacity-100" />
          </label>
        ))}
      </div>
      {error ? (
        <Problem id={`${id}-error`}>{error}</Problem>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="mt-2 text-sm text-muted">
            {hint}
          </p>
        )
      )}
    </fieldset>
  )
}
