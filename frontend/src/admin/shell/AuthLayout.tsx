import { motion } from 'framer-motion'
import { ArrowLeft } from 'lucide-react'
import { useEffect, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Cloth, type Thread } from '../../components/Cloth'
import { ThemeToggle } from '../../components/ThemeToggle'
import { useSettings } from '../../lib/settings'
import { useTitle } from './useTitle'

const THREADS: Thread[] = [3, 0, 5, 1, 4, 2, 0, 3, 1, 5, 2, 4, 0, 1].map((category, i) => ({ seed: 11 + i * 7, category }))

/** Rail colours are the same in both themes, so the cloth on the wall is too. */
const LIT = { '--ink': 'var(--rail)', '--surface': 'var(--on-rail)' } as CSSProperties

/** The cloth unrolls once a visit, not on every step between these screens. */
let unrolled = false

/** The lockup on a lit linen wall, standing on a length of cloth. The wall keeps its colour in the dark theme, as a lit room would. */
function Wall() {
  const { full_name } = useSettings().settings.brand
  useEffect(() => {
    unrolled = true
  }, [])
  return (
    <aside aria-label="Artwork" style={LIT} className="relative hidden flex-col justify-end overflow-hidden bg-on-rail lg:flex">
      <img src="/images/derived/lockup-text.webp" alt={full_name} width={1200} height={237} className="absolute top-[8vh] left-[8%] h-auto w-[min(62%,34rem)]" />
      <motion.img
        src="/images/derived/emblem-960.webp"
        alt="Two people clasp hands in front of a map of Africa, inside a heart of woven cloth."
        width={960}
        height={756}
        className="mx-auto h-auto max-h-[56vh] w-auto max-w-[84%] object-contain object-bottom"
        initial={unrolled ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.2, ease: 'easeOut' }}
      />
      <motion.div
        className="h-[22vh] shrink-0"
        initial={unrolled ? false : { clipPath: 'inset(0 100% 0 0)' }}
        animate={{ clipPath: 'inset(0 0% 0 0)' }}
        transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }}
      >
        <Cloth threads={THREADS} capacity={THREADS.length} className="block" />
      </motion.div>
    </aside>
  )
}

/** The frame around every screen seen before the CMS itself. */
export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  useTitle(title)
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.15fr_1fr]">
      <Wall />
      <div className="flex flex-col">
        <div style={LIT} className="bg-on-rail lg:hidden">
          <img src="/images/derived/lockup-1280.webp" alt="" width={1280} height={349} className="mx-auto h-auto w-full max-w-md px-6 pt-8" />
          <div className="h-10 overflow-hidden">
            <Cloth threads={THREADS} capacity={THREADS.length} className="block" />
          </div>
        </div>
        <header className="flex items-center justify-between px-5 py-3 md:px-10 lg:py-6">
          <Link to="/" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-ink">
            <ArrowLeft size={17} strokeWidth={1.75} aria-hidden="true" />
            Back to the site
          </Link>
          <ThemeToggle className="-mr-3 text-muted hover:text-ink" />
        </header>
        <main className="flex flex-1 flex-col px-5 pt-8 pb-16 md:px-10 lg:justify-center lg:pt-0 lg:pb-28">
          <div className="mx-auto w-full max-w-md">
            <h1 className="mb-8 text-5xl">{title}</h1>
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
