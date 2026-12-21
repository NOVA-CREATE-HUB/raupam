import { lazy, Suspense } from 'react'
import { EmblemStill } from '../effects/ExplodedEmblemStill'
import { useSettings, useWords } from '../lib/settings'

const ExplodedEmblem = lazy(() => import('../effects/ExplodedEmblem').then((module) => ({ default: module.ExplodedEmblem })))

/** The figures are nearly black, so this section stays linen in both themes. The drawing is kept to about one screen in height. */
export function HomeEmblem() {
  const { exploded } = useSettings().settings.features
  const words = useWords()
  const size = 'mx-auto lg:max-w-[calc(92svh+32rem)]'
  return (
    <section data-part="emblem" aria-labelledby="emblem-title" className="bg-bg py-16 text-ink lg:py-28 dark:bg-ink dark:text-bg">
      <div className="frame max-w-none">
        <h2 id="emblem-title" className="text-[clamp(2.75rem,6vw,9rem)]">
          {words('emblem.heading')}
        </h2>
        {exploded ? (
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
