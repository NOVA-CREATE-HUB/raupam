import { Check, Info, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'

const ICONS = { success: Check, error: TriangleAlert, info: Info }

/** A message beside the thing it is about. Use it inside dialogs, where toasts would sit behind. */
export function Notice({ kind = 'info', children }: { kind?: keyof typeof ICONS; children: ReactNode }) {
  const Icon = ICONS[kind]
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} className="flex items-start gap-3 rounded-md bg-neutral-fill p-4 text-sm text-neutral">
      <Icon size={18} className={`mt-0.5 shrink-0 ${kind === 'error' ? 'text-accent' : ''}`} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}
