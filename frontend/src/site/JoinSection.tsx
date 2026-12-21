import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import type { Thread } from '../components/Cloth'
import { Button } from '../components/ui/Button'
import { useSettings, useWords } from '../lib/settings'
import { useApi } from '../lib/useApi'
import { JoinForm, type Sent } from './JoinForm'
import { JoinLoom } from './JoinLoom'

/** The living cloth and the form that adds a strip to it. The heading is an h1 on its own page. */
export function JoinSection({ as: Heading = 'h2' }: { as?: 'h1' | 'h2' }) {
  const { join } = useSettings().settings
  const { data, error, reload } = useApi<{ total: number; threads: Thread[] }>('/cloth')
  const [added, setAdded] = useState<Thread[]>([])
  const [draft, setDraft] = useState(-1)
  const [sent, setSent] = useState<Sent | null>(null)
  const loom = useRef<HTMLDivElement>(null)
  const onCategory = useCallback((position: number) => setDraft(position), [])

  const total = (data?.total ?? 0) + added.length

  const onSent = (result: Sent) => {
    setSent(result)
    if (result.thread) setAdded((all) => [...all, result.thread!])
    // On a phone the loom is above the form, and the weaving is the point.
    const box = loom.current?.getBoundingClientRect()
    if (box && (box.top < 80 || box.bottom > window.innerHeight)) window.scrollBy({ top: box.top - 96, behavior: 'smooth' })
  }

  return (
    <section id="join" aria-labelledby="join-heading" className="frame py-16 md:py-28">
      <div className="grid gap-x-16 gap-y-12 lg:grid-cols-2 xl:gap-x-24">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <Heading id="join-heading" className="text-[clamp(3.25rem,8vw,7rem)] leading-[0.88]">
            {join.heading}
          </Heading>
          {join.intro && <p className="mt-6 max-w-[52ch] text-lg text-muted">{join.intro}</p>}
          <div ref={loom} className="mt-10">
            <JoinLoom threads={data?.threads ?? []} added={added} draft={draft} waiting={!sent} label={describe(total)} />
            <Tally loaded={Boolean(data)} total={total} failed={Boolean(error)} retry={reload} />
          </div>
        </div>

        <div className={sent ? 'flex flex-col lg:justify-end lg:pb-24' : 'lg:pt-6'}>
          {sent ? (
            <Thanks
              sent={sent}
              first={total === 1}
              onAgain={() => {
                setSent(null)
                setDraft(-1)
              }}
            />
          ) : (
            <JoinForm categories={join.categories} onCategory={onCategory} onSent={onSent} focusFirst={added.length > 0} />
          )}
        </div>
      </div>
    </section>
  )
}

const strips = (n: number) => `${n.toLocaleString('en-GB')} ${n === 1 ? 'strip' : 'strips'}`

const describe = (total: number) => (total === 0 ? 'A loom strung with bare warp threads, waiting for its first strip.' : `A woven cloth, one strip for each message: ${strips(total)} so far.`)

function Tally({ loaded, total, failed, retry }: { loaded: boolean; total: number; failed: boolean; retry: () => void }) {
  const words = useWords()
  if (failed)
    return (
      <p className="text-sm text-muted">
        The cloth did not load. You can still write to us.{' '}
        <button onClick={retry} className="min-h-11 text-ink underline decoration-accent underline-offset-4">
          Load it again
        </button>
      </p>
    )
  if (!loaded) return <p className="text-sm text-muted">Fetching the cloth…</p>
  return <p className="text-sm text-muted">{total === 0 ? words('join.count_none') : words('join.count', { strips: strips(total) })}</p>
}

function Thanks({ sent, first, onAgain }: { sent: Sent; first: boolean; onAgain: () => void }) {
  const words = useWords()
  // The address stands out from the sentence around it.
  const next = words('join.thanks_next').split('{email}')
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus({ preventScroll: true }), [])
  return (
    <div>
      <h3 ref={heading} tabIndex={-1} className="text-5xl leading-[0.95] wrap-anywhere outline-none md:text-6xl">
        {words(first ? 'join.thanks_first' : 'join.thanks', { name: sent.name })}
      </h3>
      <div className="mt-8 flex max-w-[52ch] flex-col gap-4 text-lg text-muted">
        <p>
          {next.map((part, i) => (
            <Fragment key={i}>
              {i > 0 && <span className="font-semibold wrap-anywhere text-ink">{sent.email}</span>}
              {part}
            </Fragment>
          ))}
        </p>
        {words('join.thanks_private') && <p>{words('join.thanks_private')}</p>}
      </div>
      <Button variant="outline" className="mt-10" onClick={onAgain}>
        {words('join.again')}
      </Button>
    </div>
  )
}
