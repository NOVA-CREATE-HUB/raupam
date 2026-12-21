import { AnimatePresence, motion } from 'framer-motion'
import { Check, TriangleAlert, X } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

type Kind = 'success' | 'error'
interface Toast {
  id: number
  kind: Kind
  message: string
}

const Context = createContext<(message: string, kind?: Kind) => void>(() => {})
let nextId = 0

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const dismiss = (id: number) => setToasts((all) => all.filter((toast) => toast.id !== id))
  const show = useCallback((message: string, kind: Kind = 'success') => {
    const id = ++nextId
    // What went wrong before has been put right by the time something succeeds.
    setToasts((all) => [...all.filter((toast) => kind === 'error' || toast.kind !== 'error').slice(-2), { id, kind, message }])
    setTimeout(() => dismiss(id), kind === 'error' ? 9000 : 6000)
  }, [])

  // Open dialogs sit in the browser's top layer. Joining it again for each message keeps messages in front.
  const shelf = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const element = shelf.current
    if (!element || toasts.length === 0) return
    if (element.matches(':popover-open')) element.hidePopover()
    element.showPopover()
  }, [toasts])

  return (
    <Context value={show}>
      {children}
      <div
        ref={shelf}
        popover="manual"
        aria-live="polite"
        className="fixed inset-auto right-4 bottom-4 m-0 w-[min(24rem,calc(100vw-2rem))] flex-col items-end gap-2 overflow-visible bg-transparent p-0 open:flex"
      >
        <AnimatePresence>
          {toasts.map(({ id, kind, message }) => (
            <motion.div
              key={id}
              layout
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex w-full items-start gap-3 bg-ink p-4 text-sm text-bg"
            >
              {kind === 'success' ? <Check size={18} className="mt-0.5 shrink-0" /> : <TriangleAlert size={18} className="mt-0.5 shrink-0" />}
              <p className="flex-1">{message}</p>
              <button type="button" onClick={() => dismiss(id)} aria-label="Dismiss message" className="-m-2 p-2">
                <X size={16} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Context>
  )
}

/** const toast = useToast(); toast('Saved'); toast('Could not save', 'error') */
export const useToast = () => useContext(Context)
