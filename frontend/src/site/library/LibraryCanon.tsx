import { ArrowUpRight } from 'lucide-react'
import { Markdown } from '../../components/Markdown'
import { Reveal } from '../../components/Reveal'
import { useWords } from '../../lib/settings'
import type { ContentItem } from '../../lib/types'
import { Blank, LoadError, Loading, Notice, SampleTag } from '../SectionParts'
import type { KindList } from '../work/data'

/** The canon as a card catalogue: one card for each area of study, each with its PDF once there is one. */
export function CanonPanel({ list }: { list: KindList }) {
  const words = useWords()
  if (list.loading)
    return (
      <Loading>
        <CanonSkeleton />
      </Loading>
    )
  if (list.error) return <LoadError error={list.error} retry={list.reload} />
  if (list.items.length === 0) return <Notice title={words('library.canon_empty')} />
  return (
    <div className="frame">
      {words('library.canon_intro') && <p className="mb-12 max-w-[40ch] font-display text-2xl leading-snug md:mb-16 md:text-3xl">{words('library.canon_intro')}</p>}
      <ul className="grid border-t border-l md:grid-cols-2 xl:grid-cols-3">
        {list.items.map((entry, i) => (
          <Entry key={entry.id} entry={entry} delay={(i % 3) * 0.08} />
        ))}
      </ul>
    </div>
  )
}

function Entry({ entry, delay }: { entry: ContentItem; delay: number }) {
  const words = useWords()
  const pdf = entry.media_url
  return (
    <li id={entry.slug} className="scroll-mt-28 border-r border-b target:bg-surface">
      <Reveal delay={delay} className="flex h-full min-h-72 flex-col gap-6 p-6 md:p-8 lg:min-h-80">
        <div className="flex items-start justify-between gap-6">
          <span aria-hidden className="mt-2 h-px w-10 bg-gold" />
          {entry.is_sample && <SampleTag />}
        </div>
        <h2 dir="auto" className="text-3xl leading-[1.05] text-balance md:text-4xl">
          {entry.title}
        </h2>
        {entry.summary && (
          <p dir="auto" className="leading-relaxed text-muted">
            {entry.summary}
          </p>
        )}
        {entry.body && <Markdown className="text-sm text-muted">{entry.body}</Markdown>}
        <div className="mt-auto border-t pt-4">
          {pdf ? (
            <a href={pdf} target="_blank" rel="noreferrer" className="group inline-flex min-h-11 items-center gap-2 font-semibold">
              <span className="underline decoration-accent underline-offset-8">
                {words('library.read_pdf')}
                <span className="sr-only">: {entry.title}</span>
              </span>
              <ArrowUpRight aria-hidden size={18} strokeWidth={1.75} className="text-accent transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>
          ) : (
            <p className="flex min-h-11 items-center text-sm text-muted">{words('library.pdf_soon')}</p>
          )}
        </div>
      </Reveal>
    </li>
  )
}

function CanonSkeleton() {
  return (
    <div className="frame min-h-dvh">
      <Blank className="h-9 max-w-xl" />
      <div className="mt-14 grid gap-px md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((n) => (
          <div key={n} className="flex min-h-72 flex-col gap-4 border p-8">
            <Blank className="h-10 w-4/5" />
            <Blank className="h-5" />
            <Blank className="mt-auto h-5 w-32" />
          </div>
        ))}
      </div>
    </div>
  )
}
