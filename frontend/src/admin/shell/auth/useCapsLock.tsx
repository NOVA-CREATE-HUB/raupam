import { ArrowBigUpDash } from 'lucide-react'
import { useState, type KeyboardEvent } from 'react'

/**
 * Notices Caps Lock while a password field has focus. Pass `events` to the field and show `note` as its
 * hint; `announce` goes in a live region that is always on the page, so screen readers hear the change.
 */
export function useCapsLock() {
  const [on, setOn] = useState(false)
  const check = (event: KeyboardEvent<HTMLInputElement>) => setOn(event.getModifierState('CapsLock'))
  return {
    on,
    events: { onKeyDown: check, onKeyUp: check, onBlur: () => setOn(false) },
    note: on ? (
      <span className="inline-flex items-center gap-1.5 font-medium text-ink">
        <ArrowBigUpDash size={16} strokeWidth={1.75} aria-hidden="true" className="text-accent" />
        Caps Lock is on
      </span>
    ) : undefined,
  }
}

export function CapsLockStatus({ on }: { on: boolean }) {
  return (
    <p role="status" className="sr-only">
      {on ? 'Caps Lock is on.' : ''}
    </p>
  )
}
