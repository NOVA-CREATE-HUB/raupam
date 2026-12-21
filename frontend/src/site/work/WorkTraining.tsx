import { Fragment } from 'react'
import { Markdown } from '../../components/Markdown'
import { Reveal } from '../../components/Reveal'
import { useWords } from '../../lib/settings'
import type { ContentItem } from '../../lib/types'
import { Blank, SampleTag } from '../SectionParts'
import { detailsOf, listOf, stepsOf, summaryBeside, type KindList } from './data'
import { ListsState } from './Parts'
import { EngineSummary, isEconomic } from './WorkEconomy'

export function TrainingPanel({ modules, engines }: { modules: KindList; engines: KindList }) {
  const words = useWords()
  // The engines that form people rather than capital stand behind the training.
  const forming = engines.items.filter((engine) => !isEconomic(engine))
  return (
    <ListsState lists={[modules, { ...engines, items: forming }]} empty={words('work.training_empty')} skeleton={<TrainingSkeleton />}>
      <div className="flex flex-col gap-24 md:gap-36">
        {modules.items.length > 0 && <Modules modules={modules.items} />}
        <Cycle />
        {forming.length > 0 && (
          <section aria-labelledby="engines-heading" className="frame">
            <h2 id="engines-heading" className="max-w-[18ch] text-5xl leading-[0.95] md:text-6xl">
              {words('work.engines_heading')}
            </h2>
            <div className="mt-12 grid gap-x-16 gap-y-20 md:mt-16 lg:grid-cols-2">
              {forming.map((engine) => (
                <div key={engine.id} className="border-t pt-10">
                  <EngineSummary engine={engine} heading="h3" />
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </ListsState>
  )
}

function Modules({ modules }: { modules: ContentItem[] }) {
  const words = useWords()
  return (
    <section aria-labelledby="modules-heading" className="frame">
      <h2 id="modules-heading" className="max-w-[16ch] text-5xl leading-[0.95] md:text-6xl">
        {words('work.modules_heading')}
      </h2>
      <ol className="mt-12 grid border-t md:mt-16 md:grid-cols-2">
        {modules.map((module, i) => {
          const { purpose, contents } = detailsOf(module, 'module')
          const listed = listOf(contents)
          return (
            <li key={module.id} id={module.slug} className="scroll-mt-28 border-b py-10 md:py-14 md:odd:border-r md:odd:pr-12 md:even:pl-12">
              <Reveal delay={(i % 2) * 0.1}>
                <p className="text-sm font-semibold text-muted">{words('work.module_number', { number: i + 1 })}</p>
                <h3 dir="auto" className="mt-3 max-w-[20ch] text-4xl leading-[1.02] md:text-5xl">
                  {module.title}
                </h3>
                {(purpose || module.summary) && (
                  <p dir="auto" className="mt-5 max-w-[46ch] text-lg leading-relaxed">
                    <span className="sr-only">{words('work.purpose')}: </span>
                    {purpose || module.summary}
                  </p>
                )}
                {summaryBeside(module, purpose) && (
                  <p dir="auto" className="mt-4 max-w-[52ch] leading-relaxed text-muted">
                    {module.summary}
                  </p>
                )}
                {module.is_sample && (
                  <p className="mt-5">
                    <SampleTag />
                  </p>
                )}
                {listed.length > 0 && (
                  <>
                    <h4 className="mt-8 text-sm font-semibold text-muted">{words('work.contents')}</h4>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {listed.map((entry, n) => (
                        <li key={n} dir="auto" className="border px-3 py-1.5 text-sm">
                          {entry}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {module.body && <Markdown className="mt-6 max-w-[60ch] text-muted">{module.body}</Markdown>}
              </Reveal>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

/** Study, serve, build, lead, teach: five words on one line, and the line turns back to its start. */
function Cycle() {
  const words = useWords()
  const steps = stepsOf(words('work.cycle'))
  if (steps.length === 0) return null
  return (
    <section aria-labelledby="cycle-heading" className="border-y bg-surface py-16 md:py-24">
      <div className="frame">
        <h2 id="cycle-heading" className="text-5xl leading-[0.95] md:text-6xl">
          {words('work.cycle_heading')}
        </h2>
        <div className="mt-10 md:mt-14 md:inline-block">
        <ol className="flex flex-col gap-1 md:flex-row md:flex-wrap md:items-baseline md:gap-x-5 lg:gap-x-8">
          {steps.map((step, i) => (
            <Fragment key={i}>
              {i > 0 && (
                <li aria-hidden className="pl-1 text-2xl leading-none text-accent md:pl-0 md:text-4xl">
                  <span className="md:hidden">↓</span>
                  <span className="max-md:hidden">→</span>
                </li>
              )}
              <li className="font-display text-5xl leading-[1.05] md:text-6xl xl:text-7xl">
                <span dir="auto">{step}</span>
              </li>
            </Fragment>
          ))}
        </ol>
        <div aria-hidden className="mt-5 flex items-center text-accent">
          <span className="-mr-1 text-xl leading-none">←</span>
          <span className="h-px flex-1 bg-accent" />
          <span className="h-4 w-px -translate-y-2 bg-accent" />
        </div>
        </div>
        {words('work.cycle_text') && <p className="mt-6 max-w-[52ch] text-lg leading-relaxed text-muted">{words('work.cycle_text')}</p>}
      </div>
    </section>
  )
}

function TrainingSkeleton() {
  return (
    <div className="frame min-h-dvh">
      <Blank className="h-14 w-80 max-w-full" />
      <div className="mt-14 grid gap-12 md:grid-cols-2">
        {[0, 1, 2, 3].map((n) => (
          <div key={n} className="flex flex-col gap-4">
            <Blank className="h-4 w-20" />
            <Blank className="h-12" />
            <Blank className="h-5" />
            <Blank className="h-5 w-2/3" />
          </div>
        ))}
      </div>
    </div>
  )
}
