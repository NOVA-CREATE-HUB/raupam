import { LoaderCircle } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { isPage, linkTarget } from '../../lib/content'

type Variant = 'solid' | 'outline' | 'quiet'

const base =
  'inline-flex min-h-11 items-center justify-center gap-2 py-3 text-sm font-semibold transition-colors duration-300 disabled:cursor-not-allowed disabled:opacity-50 in-[.cms]:rounded-md in-[.cms]:py-2.5'
const variants: Record<Variant, string> = {
  solid: 'px-6 in-[.cms]:px-5 bg-button text-on-button hover:bg-ink hover:text-bg',
  outline:
    'px-6 in-[.cms]:px-5 border border-ink text-ink hover:bg-ink hover:text-bg in-[.cms]:border-muted/40 in-[.cms]:bg-surface in-[.cms]:hover:border-ink in-[.cms]:hover:bg-surface in-[.cms]:hover:text-ink',
  quiet: 'px-3 text-ink underline decoration-muted/60 underline-offset-8 hover:decoration-accent',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  busy?: boolean
}

export function Button({ variant = 'solid', busy, className = '', children, disabled, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} disabled={disabled || busy} aria-busy={busy} className={`${base} ${variants[variant]} ${className}`} {...rest}>
      {busy && <LoaderCircle size={16} aria-hidden="true" className="animate-spin" />}
      {children}
    </button>
  )
}

/** A link that looks like a button. Pages use the router; anything else is a plain link. */
export function ButtonLink({ to, variant = 'solid', className = '', children }: { to: string; variant?: Variant; className?: string; children: ReactNode }) {
  const styles = `${base} ${variants[variant]} ${className}`
  return isPage(to) ? (
    <Link to={to} className={styles}>
      {children}
    </Link>
  ) : (
    <a href={to} {...linkTarget(to)} className={styles}>
      {children}
    </a>
  )
}
