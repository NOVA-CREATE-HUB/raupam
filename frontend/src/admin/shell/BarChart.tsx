import { useState, type KeyboardEvent, type PointerEvent } from 'react'

export interface Bar {
  /** The day or days it covers, such as "3 Mar" or "3 to 9 Mar". */
  label: string
  value: number
}

interface BarChartProps {
  title: string
  total: number
  /** What one of them is called, such as "message". */
  unit: string
  bars: Bar[]
  /** Top of the scale. Charts side by side share it, so their bars compare. */
  top: number
  /** Whether each bar is a day or a week. */
  step: 'day' | 'week'
}

/** The next round number above the largest value, always even so that the middle line is a whole number too. */
export function niceTop(largest: number): number {
  if (largest <= 4) return 4
  const size = 10 ** Math.floor(Math.log10(largest))
  return [1, 2, 4, 6, 8, 10].map((n) => n * size).find((n) => n >= largest && n % 2 === 0)!
}

export function BarChart({ title, total, unit, bars, top, step }: BarChartProps) {
  const [active, setActive] = useState<number>()
  const bar = active === undefined ? undefined : bars[active]
  const count = (value: number) => `${value} ${unit}${value === 1 ? '' : 's'}`

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    setActive(Math.min(bars.length - 1, Math.max(0, Math.floor(((event.clientX - box.left) / box.width) * bars.length))))
  }
  const walk = (event: KeyboardEvent) => {
    const last = bars.length - 1
    const from = active ?? last
    const to = { ArrowLeft: Math.max(0, from - 1), ArrowRight: Math.min(last, from + 1), Home: 0, End: last }[event.key]
    if (event.key === 'Escape') setActive(undefined)
    if (to === undefined) return
    event.preventDefault()
    setActive(to)
  }

  return (
    <figure className="min-w-0">
      <figcaption className="flex items-baseline justify-between gap-4">
        <span className="font-semibold">{title}</span>
        <span className="text-sm text-muted">{count(total)}</span>
      </figcaption>
      <div className="mt-5 grid grid-cols-[1.75rem_1fr] gap-x-2">
        <div aria-hidden="true" className="relative h-40 text-right text-xs text-muted tabular-nums">
          {[top, top / 2, 0].map((tick, i) => (
            <span key={tick} className="absolute right-0 -translate-y-1/2 leading-none" style={{ top: `${i * 50}%` }}>
              {tick}
            </span>
          ))}
        </div>
        <div
          role="group"
          tabIndex={0}
          aria-label={`${title}: ${count(total)}. Use the arrow keys to read each ${step}.`}
          className="relative h-40 touch-pan-y"
          onPointerMove={point}
          onPointerDown={point}
          onPointerLeave={() => setActive(undefined)}
          onFocus={(event) => event.currentTarget.matches(':focus-visible') && setActive(bars.length - 1)}
          onBlur={() => setActive(undefined)}
          onKeyDown={walk}
        >
          {[0, 50, 100].map((y) => (
            <span key={y} className="absolute inset-x-0 h-px bg-line" style={{ top: `${y}%` }} />
          ))}
          <div className="absolute inset-0 flex items-end">
            {bars.map(({ label, value }, i) => (
              <span key={label} className={`flex h-full flex-1 items-end justify-center px-px ${active === i ? 'bg-line/60' : ''}`}>
                {value > 0 && <span className="w-full max-w-6 rounded-t-sm bg-accent" style={{ height: `${(value / top) * 100}%` }} />}
              </span>
            ))}
          </div>
          {total === 0 && !bar && <p className="absolute inset-x-0 top-1/4 -translate-y-1/2 text-center text-sm text-muted">No {unit}s in this period.</p>}
          <div aria-live="polite">
            {bar && (
              <p
                className="pointer-events-none absolute -top-3 z-10 rounded-md bg-ink px-3 py-1.5 text-xs whitespace-nowrap text-bg"
                style={active! < bars.length / 2 ? { left: `${(active! / bars.length) * 100}%` } : { right: `${(1 - (active! + 1) / bars.length) * 100}%` }}
              >
                <strong className="font-semibold">{count(bar.value)}</strong>
                <span className="opacity-75">, {bar.label}</span>
              </p>
            )}
          </div>
        </div>
        <div aria-hidden="true" className="col-start-2 mt-2 flex justify-between text-xs text-muted">
          <span>{bars[0]?.label}</span>
          <span>{bars.at(-1)?.label}</span>
        </div>
      </div>
    </figure>
  )
}
