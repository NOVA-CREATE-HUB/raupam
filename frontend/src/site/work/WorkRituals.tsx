import { Markdown } from '../../components/Markdown'
import { Reveal } from '../../components/Reveal'
import { useWords } from '../../lib/settings'
import { Blank, SampleTag } from '../SectionParts'
import type { KindList } from './data'
import { ListsState } from './Parts'

/** Rituals as a ledger: the name on the left, what it asks of members on the right. */
export function RitualsPanel({ list }: { list: KindList }) {
  const words = useWords()
  return (
    <ListsState lists={[list]} empty={words('work.rituals_empty')} skeleton={<RitualsSkeleton />}>
      <div className="frame">
        {words('work.rituals_intro') && <p className="max-w-[40ch] font-display text-3xl leading-snug md:text-4xl">{words('work.rituals_intro')}</p>}
        <ul className="mt-12 border-b md:mt-16">
          {list.items.map((ritual) => (
            <li key={ritual.id} id={ritual.slug} className="scroll-mt-28 border-t">
              <Reveal className="grid gap-x-12 gap-y-3 py-8 md:grid-cols-12 md:py-10">
                <h2 dir="auto" className="text-3xl leading-tight md:col-span-5 md:text-4xl lg:col-span-4">
                  {ritual.title}
                </h2>
                <div className="md:col-span-7 lg:col-span-6 lg:col-start-6">
                  {ritual.summary && (
                    <p dir="auto" className="text-lg leading-relaxed md:pt-1.5">
                      {ritual.summary}
                    </p>
                  )}
                  {ritual.body && <Markdown className="mt-4 text-muted">{ritual.body}</Markdown>}
                  {ritual.is_sample && (
                    <p className="mt-4">
                      <SampleTag />
                    </p>
                  )}
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </ListsState>
  )
}

function RitualsSkeleton() {
  return (
    <div className="frame min-h-dvh">
      <Blank className="h-10 max-w-xl" />
      <div className="mt-14 flex flex-col">
        {[0, 1, 2, 3].map((n) => (
          <div key={n} className="grid gap-6 border-t py-10 md:grid-cols-12">
            <Blank className="h-9 md:col-span-4" />
            <Blank className="h-6 md:col-span-6 md:col-start-6" />
          </div>
        ))}
      </div>
    </div>
  )
}
