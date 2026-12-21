import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'

interface DialogProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  /** 'panel' slides in from the right edge; 'wide' suits images. */
  shape?: 'box' | 'panel' | 'wide'
}

const shapes = {
  box: 'in-[.cms]:rounded-lg starting:open:opacity-0 m-auto w-[min(34rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)]',
  wide: 'in-[.cms]:rounded-lg starting:open:opacity-0 m-auto w-[min(80rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)]',
  panel: 'starting:open:translate-x-full my-0 mr-0 ml-auto h-dvh max-h-none w-[min(40rem,100vw)] max-w-none',
}

/** Uses the browser's own dialog, which traps focus, and closes on Escape. */
export function Dialog({ open, onClose, title, children, shape = 'box' }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!open || !dialog) return
    const opener = document.activeElement as HTMLElement | null
    dialog.showModal()
    document.documentElement.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.documentElement.style.overflow = ''
      // React has already taken the dialog off the page here, so the browser cannot give focus back by itself.
      opener?.focus({ preventScroll: true })
    }
  }, [open])

  if (!open) return null
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => event.target === ref.current && onClose()}
      className={`bg-bg text-ink transition duration-300 ease-out backdrop:bg-[#12100e]/70 ${shapes[shape]}`}
    >
      <div className="flex items-center justify-between gap-4 border-b px-6 py-3">
        <h2 className="text-2xl">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="-mr-3 grid size-11 place-items-center">
          <X size={20} />
        </button>
      </div>
      <div className="p-6">{children}</div>
    </dialog>
  )
}
