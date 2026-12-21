import { ArrowLeft } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Band } from '../../components/Cloth'
import { ThemeToggle } from '../../components/ThemeToggle'
import { useSettings } from '../../lib/settings'
import { Emblem } from './auth/Emblem'
import { Selvedge } from './auth/Selvedge'
import { useTitle } from './useTitle'

/**
 * The artwork hangs on a lit linen wall that keeps its colour in the dark theme, as a lit room would.
 * Words on it take the wall's own ink, whichever theme is on.
 */
const LIT = {
  '--ink': 'var(--rail)',
  '--surface': 'var(--on-rail)',
  '--muted': 'color-mix(in srgb, var(--rail) 72%, var(--on-rail))',
  '--line': 'color-mix(in srgb, var(--rail) 16%, var(--on-rail))',
  '--accent': 'var(--rust)',
} as CSSProperties

function TopBar({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center justify-between px-5 py-2 sm:px-10 ${className}`}>
      <Link to="/" className="-ml-1 inline-flex min-h-11 items-center gap-2 px-1 text-sm font-medium text-muted transition-colors hover:text-ink">
        <ArrowLeft size={17} strokeWidth={1.75} aria-hidden="true" />
        Back to the site
      </Link>
      <ThemeToggle className="-mr-3 text-muted transition-colors hover:text-ink" />
    </div>
  )
}

/**
 * The organisation's name as set in the CMS. A name written as "Name – strapline" is set on two lines;
 * otherwise the strapline, if there is one, is the second line.
 */
function BrandName({ className = '' }: { className?: string }) {
  const { full_name, strapline } = useSettings().settings.brand
  const [lead = full_name, ...rest] = full_name.split(/\s+[–—-]\s+/)
  const second = rest.length ? rest.join(' – ') : strapline
  return (
    <p className={`font-display leading-[1.05] ${className}`}>
      <span className="block text-[1.9em] font-medium tracking-[-0.01em]">{lead}</span>
      {second && <span className="mt-1.5 block italic text-muted">{second}</span>}
    </p>
  )
}

/** Desktop: the emblem fills a wall of its own, edged with a strip of kente where it meets the form. */
function Wall() {
  const { tagline } = useSettings().settings.brand
  return (
    <aside aria-label="Artwork" style={LIT} className="sticky top-0 hidden h-dvh min-h-[34rem] overflow-hidden bg-on-rail text-ink lg:block">
      <div className="flex h-full flex-col py-[clamp(2rem,6vh,4rem)] pr-[calc(clamp(1.25rem,1.6vw,2rem)+clamp(2.5rem,5vw,5rem))] pl-[clamp(2.5rem,5vw,5rem)]">
        <BrandName className="max-w-[26rem] text-[clamp(1.05rem,1.25vw,1.3rem)]" />
        <div className="flex min-h-0 flex-1 items-center justify-center">
          <Emblem className="w-[min(100%,68vh,44rem)]" />
        </div>
        {tagline && (
          <p className="flex items-center gap-4 font-display text-[clamp(1.5rem,1.9vw,2rem)] leading-tight italic">
            <span aria-hidden="true" className="h-px w-10 shrink-0 bg-gold" />
            {tagline}
          </p>
        )}
      </div>
      <Selvedge className="absolute inset-y-0 right-0 w-[clamp(1.25rem,1.6vw,2rem)]" />
    </aside>
  )
}

/** Phones and tablets: the emblem and the name side by side, as in the logo, above a woven border. */
function Lintel() {
  return (
    <header style={LIT} className="bg-on-rail text-ink lg:hidden">
      <TopBar />
      <div className="mx-auto flex max-w-xl items-center gap-4 px-5 pb-5 sm:gap-6 sm:px-10 sm:pb-8">
        <Emblem className="-my-[3%] w-[clamp(6.5rem,30vw,10rem)] shrink-0" />
        <BrandName className="min-w-0 flex-1 text-[clamp(0.95rem,3.6vw,1.25rem)]" />
      </div>
      <Band />
    </header>
  )
}

/** The frame around every screen seen before the CMS itself. */
export function AuthLayout({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  useTitle(title)
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <Wall />
      <div className="flex min-w-0 flex-col overflow-x-clip">
        <Lintel />
        <header className="hidden lg:block">
          <TopBar className="lg:px-8 lg:py-5" />
        </header>
        <main className="flex flex-1 flex-col px-5 pt-10 pb-8 sm:px-10 sm:pt-14 md:justify-center md:pb-[10vh] lg:px-[clamp(3rem,6vw,7rem)] lg:pt-0 lg:pb-[12vh]">
          <div className="mx-auto w-full max-w-md lg:max-w-[25rem]">
            <h1 className="text-5xl sm:text-6xl">{title}</h1>
            {intro && <p className="mt-4 text-muted">{intro}</p>}
            <div className="mt-9">{children}</div>
          </div>
        </main>
      </div>
    </div>
  )
}
