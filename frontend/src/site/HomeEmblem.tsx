import { ExplodedEmblem } from '../effects/ExplodedEmblem'

/** The figures are nearly black, so this section stays linen in both themes. The drawing is kept to about one screen in height. */
export function HomeEmblem() {
  return (
    <section aria-labelledby="emblem-title" className="bg-bg py-16 text-ink lg:py-28 dark:bg-ink dark:text-bg">
      <div className="frame max-w-none">
        <h2 id="emblem-title" className="text-[clamp(2.75rem,6vw,9rem)]">
          Four parts, one emblem.
        </h2>
        <ExplodedEmblem className="mx-auto lg:max-w-[calc(92svh+32rem)] [&>div]:px-0!" />
      </div>
    </section>
  )
}
