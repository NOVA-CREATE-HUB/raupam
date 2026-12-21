import { AnimatePresence, motion } from 'framer-motion'
import { Check, TriangleAlert, X } from 'lucide-react'
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'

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
    setToasts((all) => [...all.slice(-2), { id, kind, message }])
    setTimeout(() => dismiss(id), kind === 'error' ? 9000 : 6000)
  }, [])

  return (
    <Context value={show}>
      {children}
      <div aria-live="polite" className="fixed inset-x-4 bottom-4 z-80 flex flex-col items-end gap-2 sm:left-auto sm:w-96">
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
              <button onClick={() => dismiss(id)} aria-label="Dismiss message" className="-m-2 p-2">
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
