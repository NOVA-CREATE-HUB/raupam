interface TabsProps<T extends string> {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}

/** A row of choices that filters or switches what is below it. Scrolls sideways when it does not fit. */
export function Tabs<T extends string>({ label, value, options, onChange }: TabsProps<T>) {
  return (
    <div role="group" aria-label={label} className="-mx-1 flex max-w-full gap-6 overflow-x-auto border-b px-1 [scrollbar-width:none]">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="min-h-11 shrink-0 border-b-2 border-transparent text-sm font-medium text-muted -outline-offset-2 transition-colors hover:text-ink aria-pressed:border-accent aria-pressed:text-ink"
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
