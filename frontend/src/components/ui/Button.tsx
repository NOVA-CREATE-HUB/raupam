import { Loader } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router-dom'

type Variant = 'solid' | 'outline' | 'quiet'

const base =
  'inline-flex min-h-11 items-center justify-center gap-2 px-6 py-3 text-sm font-semibold transition-colors duration-300 disabled:cursor-not-allowed disabled:opacity-50 in-[.cms]:rounded-md'
const variants: Record<Variant, string> = {
  solid: 'bg-button text-on-button hover:bg-ink hover:text-bg',
  outline: 'border border-ink text-ink hover:bg-ink hover:text-bg',
  quiet: 'px-3 text-ink underline decoration-line underline-offset-8 hover:decoration-accent',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  busy?: boolean
}

export function Button({ variant = 'solid', busy, className = '', children, disabled, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} disabled={disabled || busy} aria-busy={busy} className={`${base} ${variants[variant]} ${className}`} {...rest}>
      {busy && <Loader size={16} className="animate-spin" />}
      {children}
    </button>
  )
}

/** A link that looks like a button. Pages use the router; anything else is a plain link. */
export function ButtonLink({ to, variant = 'solid', className = '', children }: { to: string; variant?: Variant; className?: string; children: ReactNode }) {
  const styles = `${base} ${variants[variant]} ${className}`
  return to.startsWith('/') ? (
    <Link to={to} className={styles}>
      {children}
    </Link>
  ) : (
    <a href={to} className={styles}>
      {children}
    </a>
  )
}
