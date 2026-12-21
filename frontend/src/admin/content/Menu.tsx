import { Ellipsis } from 'lucide-react'
import { useId, useRef, useState, type KeyboardEvent } from 'react'

export interface MenuItem {
  label: string
  onSelect: () => void
  /** Draws a line above, to set apart actions that remove something. */
  apart?: boolean
}

/** A "more actions" button. The popover sits in the browser's top layer, so tables cannot clip it. */
export function Menu({ label, items, className = '' }: { label: string; items: MenuItem[]; className?: string }) {
  const id = useId()
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)

  function place() {
    const anchor = button.current!.getBoundingClientRect()
    const panel = menu.current!
    const below = anchor.bottom + 6
    const fits = below + panel.offsetHeight < window.innerHeight - 8
    panel.style.top = `${fits ? below : Math.max(8, anchor.top - panel.offsetHeight - 6)}px`
    panel.style.left = `${Math.max(8, anchor.right - panel.offsetWidth)}px`
  }

  function onKeyDown(event: KeyboardEvent) {
    const options = [...menu.current!.querySelectorAll('button')]
    const at = options.indexOf(document.activeElement as HTMLButtonElement)
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: options.length - 1 }[event.key]
    if (event.key === 'Tab') menu.current!.hidePopover()
    if (to === undefined) return
    event.preventDefault()
    options[(to + options.length) % options.length]?.focus()
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        popoverTarget={id}
        className={`grid size-11 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-line hover:text-ink aria-expanded:bg-line aria-expanded:text-ink ${className}`}
      >
        <Ellipsis size={18} />
      </button>
      <div
        ref={menu}
        id={id}
        popover="auto"
        role="menu"
        aria-label={label}
        onKeyDown={onKeyDown}
        onToggle={(event) => {
          const opened = event.newState === 'open'
          setOpen(opened)
          if (!opened) return
          place()
          menu.current!.querySelector('button')?.focus()
        }}
        className="fixed inset-auto m-0 min-w-52 rounded-lg bg-surface p-1.5 text-ink shadow-[0_12px_40px_-8px_rgb(0_0_0/0.35)]"
      >
        {items.map((item) => (
          <div key={item.label} role="none" className={item.apart ? 'mt-1.5 border-t pt-1.5' : ''}>
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => {
                menu.current!.hidePopover()
                item.onSelect()
              }}
              className="flex min-h-11 w-full items-center rounded-md px-3 text-left text-sm hover:bg-line focus-visible:bg-line focus-visible:-outline-offset-2 md:min-h-10"
            >
              {item.label}
            </button>
          </div>
        ))}
      </div>
    </>
  )
}
