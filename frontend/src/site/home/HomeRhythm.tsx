import { useSettings, useWords } from '../../lib/settings'
import { PartHead } from './parts'

/** The year as four quarters on one line, with the one we are in marked. On a phone the line runs down the page. */
export function HomeRhythm() {
  const { rhythm } = useSettings().settings
  const words = useWords()
  // Each keeps its number, so that a blank quarter does not move the mark onto the next one.
  const quarters = rhythm.quarters.map((quarter, index) => ({ ...quarter, number: index + 1 })).filter(({ label, title, body }) => label || title || body)
  if (!quarters.length) return null

  return (
    <section data-part="rhythm" id="rhythm" aria-labelledby="rhythm-title" className="py-20 lg:py-32">
      <div className="frame max-w-none">
        <PartHead id="rhythm-title" title={rhythm.heading} intro={rhythm.intro} />
        <ol className="relative mt-12 grid lg:mt-16 lg:grid-cols-4">
          {quarters.map(({ label, title, body, number }) => {
            const now = rhythm.current === number
            return (
              <li key={number} aria-current={now ? 'step' : undefined} className="relative border-l py-7 pl-7 lg:border-t lg:border-l-0 lg:py-0 lg:pt-9 lg:pr-8 lg:pl-0">
                {now && <span aria-hidden="true" className="absolute inset-y-0 -left-px w-0.5 bg-accent lg:inset-x-0 lg:-top-px lg:bottom-auto lg:left-0 lg:h-0.5 lg:w-auto" />}
                <span aria-hidden="true" className={`absolute top-8.5 -left-[5px] size-[9px] rotate-45 lg:-top-[5px] lg:left-0 ${now ? 'bg-accent' : 'border border-ink bg-bg'}`} />
                <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <span className={`font-display text-5xl leading-none font-medium lining-nums lg:text-6xl ${now ? 'text-accent' : ''}`}>{label}</span>
                  {now && <span className="bg-button px-2 py-0.5 text-xs font-semibold text-on-button">{words('home.rhythm_current')}</span>}
                </p>
                {title && <h3 className="mt-4 text-2xl leading-tight lg:text-[1.75rem]">{title}</h3>}
                {body && <p className="mt-3 max-w-sm text-muted">{body}</p>}
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
