import { useState } from 'react'
import type { Stats } from '../../lib/types'
import { BarChart, niceTop } from './BarChart'

type Daily = Stats['period']['daily']
interface Span {
  label: string
  submissions: number
  subscribers: number
}

const sum = (days: Daily, key: 'submissions' | 'subscribers') => days.reduce((total, day) => total + day[key], 0)
/** Dates arrive as days, so they are read as UTC to keep them from slipping a day in some time zones. */
const short = (date: string) => new Date(date.slice(0, 10)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/** "3 Mar", "3 to 9 Mar" or "28 Mar to 3 Apr". */
function labelOf(first: string, last: string): string {
  if (first === last) return short(first)
  return first.slice(0, 7) === last.slice(0, 7) ? `${Number(first.slice(8, 10))} to ${short(last)}` : `${short(first)} to ${short(last)}`
}

/** Ninety bars are too thin to read, so long periods are shown a week at a time, counted back from today. */
function spansOf(daily: Daily): Span[] {
  const size = daily.length > 31 ? 7 : 1
  const spans: Span[] = []
  for (let end = daily.length; end > 0; end -= size) {
    const days = daily.slice(Math.max(0, end - size), end)
    spans.unshift({ label: labelOf(days[0]!.date, days.at(-1)!.date), submissions: sum(days, 'submissions'), subscribers: sum(days, 'subscribers') })
  }
  return spans
}

export function Trends({ daily }: { daily: Daily }) {
  const [asTable, setAsTable] = useState(false)
  const spans = spansOf(daily)
  const step = daily.length > 31 ? 'week' : 'day'
  const shortest = step === 'week' ? daily.length % 7 : 0
  const top = niceTop(Math.max(...spans.flatMap((span) => [span.submissions, span.subscribers]), 0))

  return (
    <div>
      {asTable ? (
        <div className="max-h-72 overflow-y-auto" tabIndex={0} role="region" aria-label="Messages and new subscribers">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-surface text-muted">
              <tr>
                <th scope="col" className="py-2 pr-4 font-medium">{step === 'day' ? 'Day' : 'Week'}</th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">Messages</th>
                <th scope="col" className="py-2 text-right font-medium">New subscribers</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {spans.toReversed().map((span) => (
                <tr key={span.label} className="border-t">
                  <th scope="row" className="py-2 pr-4 font-normal">{span.label}</th>
                  <td className="py-2 pr-4 text-right">{span.submissions}</td>
                  <td className="py-2 text-right">{span.subscribers}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-x-10 gap-y-8 md:grid-cols-2">
          <BarChart title="Messages" unit="message" step={step} top={top} total={sum(daily, 'submissions')} bars={spans.map((span) => ({ label: span.label, value: span.submissions }))} />
          <BarChart title="New subscribers" unit="new subscriber" step={step} top={top} total={sum(daily, 'subscribers')} bars={spans.map((span) => ({ label: span.label, value: span.subscribers }))} />
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 text-sm text-muted">
        <p>
          Each {asTable ? 'row' : 'bar'} is one {step}.{shortest > 0 && ` The earliest covers ${shortest} days.`}
        </p>
        <button onClick={() => setAsTable(!asTable)} className="min-h-11 font-medium text-ink underline decoration-accent underline-offset-4">
          {asTable ? 'Show as charts' : 'Show as a table'}
        </button>
      </div>
    </div>
  )
}
