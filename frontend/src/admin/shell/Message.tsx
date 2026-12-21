import { Check, Info, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'

const KINDS = {
  note: { Icon: Info, look: 'bg-neutral-fill text-neutral' },
  done: { Icon: Check, look: 'bg-good-fill text-good' },
  problem: { Icon: TriangleAlert, look: 'bg-hold-fill text-hold' },
}

/** A message about the whole form, read out as soon as it appears. */
export function Message({ kind = 'note', children }: { kind?: keyof typeof KINDS; children: ReactNode }) {
  const { Icon, look } = KINDS[kind]
  return (
    <p role={kind === 'problem' ? 'alert' : 'status'} className={`mb-6 flex gap-3 rounded-md px-4 py-3 text-sm font-medium ${look}`}>
      <Icon size={18} strokeWidth={1.75} aria-hidden="true" className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </p>
  )
}
