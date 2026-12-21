import { Check } from 'lucide-react'
import type { ComponentProps } from 'react'

/** A square tick box in the site's own colours. Goes inside a label. */
export function Checkbox({ className = '', ...rest }: Omit<ComponentProps<'input'>, 'type'>) {
  return (
    <span className={`relative grid size-5 shrink-0 place-items-center ${className}`}>
      <input
        type="checkbox"
        className="peer size-5 cursor-pointer appearance-none border border-muted bg-surface transition-colors duration-200 checked:border-button checked:bg-button hover:border-ink aria-invalid:border-accent forced-colors:appearance-auto"
        {...rest}
      />
      <Check size={15} strokeWidth={3} aria-hidden="true" className="pointer-events-none absolute text-on-button opacity-0 peer-checked:opacity-100 forced-colors:hidden" />
    </span>
  )
}
