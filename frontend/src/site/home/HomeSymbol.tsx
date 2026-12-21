import { lazy, Suspense } from 'react'
import { Markdown } from '../../components/Markdown'
import { EmblemStill } from '../../effects/ExplodedEmblemStill'
import { useSettings, useWords } from '../../lib/settings'
import { SiteTextLink } from '../SiteTextLink'

const ExplodedEmblem = lazy(() => import('../../effects/ExplodedEmblem').then((module) => ({ default: module.ExplodedEmblem })))

/** The emblem as the institution's symbol. The figures are nearly black, so this part stays linen in both themes. */
export function HomeSymbol() {
  const { symbol, features } = useSettings().settings
  const words = useWords()
  const link = words('home.symbol_link')
  const size = 'mx-auto lg:max-w-[calc(80svh+26rem)]'
  return (
    <section data-part="symbol" id="symbol" aria-labelledby="symbol-title" className="bg-bg py-20 text-ink lg:py-32 dark:bg-ink dark:text-bg">
      <div className="frame max-w-none">
        <div className="grid gap-x-10 gap-y-6 lg:grid-cols-12 lg:items-end">
          <h2 id="symbol-title" className="text-[clamp(2.5rem,5.4vw,6rem)] leading-[0.95] lg:col-span-6">
            {symbol.heading}
          </h2>
          <div className="lg:col-span-5 lg:col-start-8 lg:pb-2">
            {symbol.body && <Markdown className="max-w-xl text-lg [&_a]:decoration-accent dark:text-bg">{symbol.body}</Markdown>}
            {link && (
              <SiteTextLink to="/library?tab=mural" className="mt-4 dark:decoration-bg/40">
                {link}
              </SiteTextLink>
            )}
          </div>
        </div>
        {features.exploded ? (
          <Suspense fallback={<EmblemStill className={size} />}>
            <ExplodedEmblem className={`${size} [&>div]:px-0!`} />
          </Suspense>
        ) : (
          <EmblemStill className={size} />
        )}
      </div>
    </section>
  )
}
