import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

/** The quiet way onwards at the end or side of a section. */
export function SiteTextLink({ to, className = '', children }: { to: string; className?: string; children: ReactNode }) {
  return (
    <Link to={to} className={`inline-flex min-h-11 items-center text-sm font-semibold underline decoration-ink/35 decoration-1 underline-offset-8 transition-colors duration-300 hover:decoration-accent hover:decoration-2 ${className}`}>
      {children}
    </Link>
  )
}
