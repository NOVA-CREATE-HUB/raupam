import type { CSSProperties } from 'react'
import { Markdown } from '../../components/Markdown'
import { Reveal } from '../../components/Reveal'
import { useWords } from '../../lib/settings'
import type { ContentItem } from '../../lib/types'
import { Blank, SampleTag } from '../SectionParts'
import { detailsOf, linesOf, listOf, summaryBeside, type KindList } from './data'
import { Fact, ListsState, RuledList } from './Parts'

/** The engine that funds the work. Editors may rename it, so it is known by "econom" in its address or name. */
export const isEconomic = (engine: ContentItem) => /econom/i.test(`${engine.slug} ${engine.title}`)

export function EconomyPanel({ engines, layers, decades }: { engines: KindList; layers: KindList; decades: KindList }) {
  const words = useWords()
  const engine = engines.items.find(isEconomic)
  const principles = linesOf(words('work.principles'))
  const economic = { ...engines, items: engine ? [engine] : [] }
  return (
    <ListsState lists={[economic, layers, decades]} empty={words('work.economy_empty')} skeleton={<EconomySkeleton />}>
      <div className="flex flex-col gap-24 md:gap-36">
        {engine && <EngineSummary engine={engine} />}
        {layers.items.length > 0 && <Layers layers={layers.items} />}
        {principles.length > 0 && <Principles principles={principles} />}
        {decades.items.length > 0 && <Decades decades={decades.items} />}
      </div>
    </ListsState>
  )
}

/** An engine's purpose, set large, and what it is made of. Also used on the training tab. */
export function EngineSummary({ engine, heading = 'h2' }: { engine: ContentItem; heading?: 'h2' | 'h3' }) {
  const words = useWords()
  const { purpose, institutions, outputs, metric } = detailsOf(engine, 'engine')
  const Heading = heading
  const wide = heading === 'h2'
  return (
    <section id={engine.slug} aria-labelledby={`${engine.slug}-name`} className={`scroll-mt-28 ${wide ? 'frame' : ''}`}>
      <Reveal className={`grid gap-x-12 gap-y-10 ${wide ? 'lg:grid-cols-12' : ''}`}>
        <div className={wide ? 'lg:col-span-7' : ''}>
          <Heading id={`${engine.slug}-name`} dir="auto" className={wide ? 'text-5xl leading-[0.95] md:text-7xl' : 'text-4xl leading-none md:text-5xl'}>
            {engine.title}
          </Heading>
          {(purpose || engine.summary) && (
            <p dir="auto" className={`mt-6 max-w-[34ch] font-display leading-snug ${wide ? 'text-3xl md:text-4xl' : 'text-2xl'}`}>
              <span className="sr-only">{words('work.purpose')}: </span>
              {purpose || engine.summary}
            </p>
          )}
          {summaryBeside(engine, purpose) && (
            <p dir="auto" className="mt-5 max-w-[56ch] text-lg leading-relaxed text-muted">
              {engine.summary}
            </p>
          )}
          {engine.is_sample && (
            <p className="mt-6">
              <SampleTag />
            </p>
          )}
          {engine.body && <Markdown className="mt-8 max-w-[60ch] text-lg">{engine.body}</Markdown>}
        </div>
        <dl className={`grid gap-8 ${wide ? 'sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1' : ''}`}>
          <Fact label={words('work.institutions')}>{listOf(institutions).length > 0 && <RuledList items={listOf(institutions)} />}</Fact>
          <Fact label={words('work.outputs')}>{listOf(outputs).length > 0 && <RuledList items={listOf(outputs)} />}</Fact>
          <Fact label={words('work.metric')} className={wide ? 'sm:col-span-2 lg:col-span-1' : ''}>
            {metric && <p dir="auto" className="border-l-2 border-gold pl-4 font-display text-2xl leading-snug">{metric}</p>}
          </Fact>
        </dl>
      </Reveal>
    </section>
  )
}

/**
 * The layers stand as a stepped stack: the first, the base that every member stands on, is widest and
 * at the bottom, and each layer sits a little shorter on the one before. Read in order, first to last.
 */
function Layers({ layers }: { layers: ContentItem[] }) {
  const words = useWords()
  const steps = layers.length
  return (
    <section aria-labelledby="layers-heading" className="frame">
      <h2 id="layers-heading" className="max-w-[18ch] text-5xl leading-[0.95] md:text-6xl">
        {words('work.layers_heading')}
      </h2>
      <ol className="mt-12 flex flex-col-reverse md:mt-16">
        {layers.map((layer, i) => {
          // Each step up from the base is a little shorter, on wider screens only; the words stay in line.
          const inset = `${((i / Math.max(steps - 1, 1)) * 24).toFixed(2)}%`
          return (
            <li key={layer.id} id={layer.slug} className="scroll-mt-28 md:mr-(--inset)" style={{ '--inset': inset } as CSSProperties}>
              <Reveal delay={(steps - 1 - i) * 0.08} className={`grid gap-x-10 gap-y-2 border-x border-t bg-surface px-5 py-6 md:grid-cols-[6rem_minmax(0,17rem)_minmax(0,1fr)] md:px-8 md:py-7 ${i === 0 ? 'border-b' : ''}`}>
                <p className="text-sm font-semibold text-muted md:pt-2">{words('work.layer_number', { number: i + 1 })}</p>
                <h3 dir="auto" className="text-3xl leading-tight md:text-[2rem]">
                  {layer.title}
                </h3>
                <div className="flex flex-col items-start gap-3 md:pt-1.5">
                  {layer.summary && (
                    <p dir="auto" className="max-w-[52ch] leading-relaxed text-muted">
                      {layer.summary}
                    </p>
                  )}
                  {layer.is_sample && <SampleTag />}
                </div>
              </Reveal>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function Principles({ principles }: { principles: string[] }) {
  const words = useWords()
  return (
    <section aria-labelledby="principles-heading" className="frame grid gap-x-12 gap-y-8 lg:grid-cols-12">
      <h2 id="principles-heading" className="text-5xl leading-[0.95] md:text-6xl lg:col-span-4">
        {words('work.principles_heading')}
      </h2>
      <ul className="grid gap-x-12 sm:grid-cols-2 lg:col-span-8">
        {principles.map((principle, i) => (
          <li key={i} dir="auto" className="flex gap-4 border-t py-5 font-display text-2xl leading-snug">
            <span aria-hidden className="mt-3 size-1.5 shrink-0 bg-accent" />
            {principle}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Whether a title only repeats the list under it, as "Food systems, digital services" does. */
const letters = (text: string) => text.toLowerCase().replace(/[^\p{L}]/gu, '')
const restates = (title: string, list: string[]) => list.length > 0 && letters(title) === letters(list.join(''))

/** Three decades side by side, like a ruler laid along the years. */
function Decades({ decades }: { decades: ContentItem[] }) {
  const words = useWords()
  return (
    <section aria-labelledby="decades-heading" className="frame">
      <h2 id="decades-heading" className="max-w-[16ch] text-5xl leading-[0.95] md:text-6xl">
        {words('work.decades_heading')}
      </h2>
      <ol className="mt-12 grid md:mt-16 md:grid-cols-3">
        {decades.map((decade, i) => {
          const { decade: when, sectors } = detailsOf(decade, 'decade')
          const listed = listOf(sectors)
          return (
            <li key={decade.id} id={decade.slug} className="relative scroll-mt-28 border-t-2 border-ink pt-6 pb-10 md:pr-10 md:pb-0 md:pl-10 md:first:pl-0">
              <span aria-hidden className="absolute -top-2.5 left-0 h-4 w-0.5 bg-ink" />
              <Reveal delay={i * 0.1}>
                <h3 dir="auto" className="text-3xl leading-tight md:text-4xl">
                  {when || decade.title}
                </h3>
                {when && !restates(decade.title, listed) && (
                  <p dir="auto" className="mt-3 font-display text-2xl leading-snug text-muted">
                    {decade.title}
                  </p>
                )}
                {listed.length > 0 && (
                  <ul className="mt-6 flex flex-col gap-2 text-lg">
                    {listed.map((sector, n) => (
                      <li key={n} dir="auto" className="flex items-baseline gap-3">
                        <span aria-hidden className="size-1.5 shrink-0 translate-y-[-0.2em] bg-gold" />
                        {sector}
                      </li>
                    ))}
                  </ul>
                )}
                {decade.summary && <p dir="auto" className="mt-4 text-muted">{decade.summary}</p>}
                {decade.is_sample && (
                  <p className="mt-4">
                    <SampleTag />
                  </p>
                )}
              </Reveal>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function EconomySkeleton() {
  return (
    <div className="frame flex min-h-dvh flex-col gap-16">
      <div className="grid gap-12 lg:grid-cols-12">
        <div className="flex flex-col gap-5 lg:col-span-7">
          <Blank className="h-16 w-3/4" />
          <Blank className="h-8" />
          <Blank className="h-8 w-2/3" />
        </div>
        <div className="flex flex-col gap-3 lg:col-span-5">
          <Blank className="h-4 w-24" />
          <Blank className="h-32" />
        </div>
      </div>
      <div className="flex flex-col-reverse">
        {[0, 1, 2, 3, 4].map((n) => (
          <Blank key={n} className="mb-px h-20" />
        ))}
      </div>
    </div>
  )
}
