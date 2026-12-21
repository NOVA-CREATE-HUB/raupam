import { Check } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type ComponentPropsWithRef, type KeyboardEvent } from 'react'

interface Choice {
  index: number
  text: string
  disabled: boolean
  /** The name of the group it is in, when it is the first of that group. */
  group?: string
}

const GAP = 6
const EDGE = 8

function choicesOf(select: HTMLSelectElement): Choice[] {
  let last: string | undefined
  return [...select.options].map((option, index) => {
    const parent = option.parentElement
    const group = parent instanceof HTMLOptGroupElement ? parent.label : undefined
    const first = group !== last ? group : undefined
    last = group
    return { index, text: option.text, disabled: option.disabled || (parent instanceof HTMLOptGroupElement && parent.disabled), group: first }
  })
}

/**
 * A select whose list is drawn in the site's own style. The browser's own control stays underneath: it
 * holds the value, the focus and the label, so forms and screen readers meet an ordinary select. On a
 * touch screen the device's own picker opens, which is easier to use there.
 */
export function Dropdown({ ref, className, children, onKeyDown, onBlur, ...rest }: ComponentPropsWithRef<'select'>) {
  const id = useId()
  const select = useRef<HTMLSelectElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const touched = useRef(false)
  const typed = useRef({ text: '', at: 0 })
  const [choices, setChoices] = useState<Choice[] | null>(null)
  const [active, setActive] = useState(-1)
  const open = choices !== null

  const show = () => {
    const found = choicesOf(select.current!)
    if (!found.length) return
    setChoices(found)
    setActive(select.current!.selectedIndex)
  }
  const close = () => setChoices(null)

  function choose(index: number) {
    const element = select.current!
    close()
    if (element.selectedIndex === index || element.options[index]?.disabled) return
    element.selectedIndex = index
    element.dispatchEvent(new Event('input', { bubbles: true }))
    element.dispatchEvent(new Event('change', { bubbles: true }))
  }

  // Shown in the browser's top layer, so neither a panel that scrolls nor a dialog can cut it off.
  useLayoutEffect(() => {
    const panel = list.current
    if (!open || !panel) return
    panel.showPopover()
    const anchor = select.current!.getBoundingClientRect()
    panel.style.minWidth = `${anchor.width}px`
    const below = window.innerHeight - anchor.bottom - GAP - EDGE
    const above = anchor.top - GAP - EDGE
    const up = panel.offsetHeight > below && above > below
    panel.style.maxHeight = `min(22rem, ${up ? above : below}px)`
    panel.style.top = `${up ? anchor.top - GAP - panel.offsetHeight : anchor.bottom + GAP}px`
    panel.style.left = `${Math.max(EDGE, Math.min(anchor.left, window.innerWidth - panel.offsetWidth - EDGE))}px`
    panel.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })

    const away = (event: Event) => {
      const target = event.target as Node
      if (!panel.contains(target) && target !== select.current) close()
    }
    const moved = (event: Event) => event.target !== panel && close()
    document.addEventListener('pointerdown', away, true)
    document.addEventListener('scroll', moved, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('pointerdown', away, true)
      document.removeEventListener('scroll', moved, true)
      window.removeEventListener('resize', close)
    }
  }, [open])

  useEffect(() => {
    if (open) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: 'nearest' })
  }, [open, active, id])

  /** The next choice that can be taken, going up or down from a place in the list. */
  const step = (from: number, by: 1 | -1) => {
    let to = from
    do to += by
    while (choices![to]?.disabled)
    return choices![to] ? to : from
  }

  function onKey(event: KeyboardEvent<HTMLSelectElement>) {
    onKeyDown?.(event)
    if (event.defaultPrevented || event.metaKey || event.ctrlKey) return
    const { key } = event
    if (!open) {
      if (![' ', 'Enter', 'ArrowDown', 'ArrowUp'].includes(key)) return
      event.preventDefault()
      show()
      return
    }
    if (key === 'Tab') return choose(active)
    const last = choices.length
    const to = { ArrowDown: () => step(active, 1), ArrowUp: () => step(active, -1), Home: () => step(-1, 1), End: () => step(last, -1) }[key]
    const letter = key.length === 1 && (key !== ' ' || (typed.current.text && event.timeStamp - typed.current.at < 700))
    if (to) setActive(to())
    else if (key === 'Escape') close()
    else if (letter) {
      const text = (event.timeStamp - typed.current.at < 700 ? typed.current.text : '') + key.toLowerCase()
      typed.current = { text, at: event.timeStamp }
      const found = choices.find((choice) => !choice.disabled && choice.text.toLowerCase().startsWith(text))
      if (found) setActive(found.index)
    } else if (key === 'Enter' || key === ' ') choose(active)
    else return
    // Escape closes the list alone, not the dialog around it.
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <>
      <select
        ref={(element) => {
          select.current = element
          if (typeof ref === 'function') ref(element)
          else if (ref) ref.current = element
        }}
        className={`appearance-none ${className ?? ''}`}
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-activedescendant={open && active >= 0 ? `${id}-${active}` : undefined}
        onPointerDown={(event) => (touched.current = event.pointerType === 'touch')}
        onMouseDown={(event) => {
          if (event.button !== 0 || touched.current) return
          event.preventDefault()
          event.currentTarget.focus({ preventScroll: true })
          if (open) close()
          else show()
        }}
        onKeyDown={onKey}
        onBlur={(event) => {
          close()
          onBlur?.(event)
        }}
        {...rest}
      >
        {children}
      </select>
      {open && (
        <div
          ref={list}
          id={`${id}-list`}
          popover="manual"
          role="listbox"
          aria-label="Choices"
          // The focus stays on the select.
          onMouseDown={(event) => event.preventDefault()}
          className="fixed inset-auto m-0 max-w-[calc(100vw-1rem)] overflow-y-auto overscroll-contain border border-muted/40 bg-surface p-1.5 text-base text-ink shadow-[0_16px_44px_-12px_rgb(26_4_3/0.45)] transition duration-150 [scrollbar-width:thin] starting:-translate-y-1 starting:opacity-0 in-[.cms]:rounded-lg md:text-sm"
        >
          {choices.map((choice) => {
            const picked = choice.index === select.current?.selectedIndex
            return (
              <div key={choice.index} role="none">
                {choice.group && (
                  <p role="presentation" className="px-3 pt-3 pb-1 text-xs font-semibold text-muted">
                    {choice.group}
                  </p>
                )}
                <div
                  id={`${id}-${choice.index}`}
                  role="option"
                  aria-selected={picked}
                  aria-disabled={choice.disabled || undefined}
                  data-active={choice.index === active || undefined}
                  onPointerMove={() => !choice.disabled && active !== choice.index && setActive(choice.index)}
                  onClick={() => !choice.disabled && choose(choice.index)}
                  className="flex min-h-10 cursor-pointer items-center justify-between gap-4 px-3 py-2 aria-disabled:cursor-default aria-disabled:opacity-50 aria-selected:font-semibold data-active:bg-line in-[.cms]:rounded-md"
                >
                  {choice.text || '\u00a0'}
                  <Check size={16} strokeWidth={2.25} aria-hidden="true" className={`shrink-0 text-accent ${picked ? '' : 'invisible'}`} />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </>
  )
}
