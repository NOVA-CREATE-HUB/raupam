import type { ReactNode } from 'react'
import { Button } from '../components/ui/Button'
import type { ApiError } from '../lib/api'
import { useWords } from '../lib/settings'

export function Loading({ children }: { children: ReactNode }) {
  return (
    <div role="status" aria-label="Loading">
      <div aria-hidden className="animate-pulse">
        {children}
      </div>
    </div>
  )
}

export const Blank = ({ className = '' }: { className?: string }) => <div className={`bg-line/70 ${className}`} />

export function Notice({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="frame py-24 md:py-32">
      <p className="max-w-3xl font-display text-4xl leading-tight md:text-5xl">{title}</p>
      {children && <div className="mt-6 max-w-lg text-muted">{children}</div>}
    </div>
  )
}

export function LoadError({ error, retry }: { error: ApiError; retry: () => void }) {
  const words = useWords()
  return (
    <div role="alert">
      <Notice title={words('home.error')}>
        <p>{error.message}</p>
        <Button variant="outline" className="mt-6" onClick={retry}>
          {words('home.retry')}
        </Button>
      </Notice>
    </div>
  )
}

/** Marks entries that stand in for real ones. */
export function SampleTag() {
  const words = useWords()
  return <span className="inline-block border border-gold px-2 py-0.5 text-xs leading-5 font-semibold text-ink">{words('item.sample')}</span>
}

/** Top of each listing page. */
export function SectionHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="frame grid gap-x-12 gap-y-6 pt-14 pb-10 md:pt-24 md:pb-14 lg:grid-cols-12 lg:items-end">
      <h1 className="text-[clamp(3.5rem,11vw,10rem)] leading-[0.86] wrap-anywhere lg:col-span-8">{title}</h1>
      {children && <p className="max-w-md text-lg text-muted lg:col-span-4 lg:pb-3">{children}</p>}
    </header>
  )
}
