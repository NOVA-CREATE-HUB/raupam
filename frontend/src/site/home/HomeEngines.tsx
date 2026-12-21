import { useInView } from 'framer-motion'
import { useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { useStill } from '../../lib/motion'
import { useWords } from '../../lib/settings'
import type { ContentItem } from '../../lib/types'
import type { EngineDetails } from '../../../../backend/src/shared/kinds'
import { SampleTag } from '../SectionParts'
import { summaryBeside } from '../work/data'
import { List, PartHead, PartStatus, usePublished } from './parts'

/** The logo's dyes, one an engine, in the order the loop turns. */
const DYES = ['var(--accent)', 'var(--gold)', 'var(--leaf)']
const SIZE = 400
const RADIUS = 150
/** Space left on the ring either side of a node, in radians. */
const GAP = 0.3

const angleOf = (index: number, count: number) => -Math.PI / 2 + (index / count) * Math.PI * 2
const at = (angle: number, radius = RADIUS) => [SIZE / 2 + radius * Math.cos(angle), SIZE / 2 + radius * Math.sin(angle)] as const

/** The stretch of ring from one engine to the next, ending in an arrowhead that points the way round. */
function arcOf(index: number, count: number) {
  const from = angleOf(index, count) + GAP
  const to = angleOf(index + 1, count) - GAP
  const [x1, y1] = at(from)
  const [x2, y2] = at(to)
  const large = to - from > Math.PI ? 1 : 0
  // The tangent at the end, turned back on itself and opened 28 degrees either way.
  const head = (turn: number) => {
    const back = to - Math.PI / 2 + turn
    return `${x2 + 11 * Math.cos(back + Math.PI)} ${y2 + 11 * Math.sin(back + Math.PI)}`
  }
  return { ring: `M${x1} ${y1}A${RADIUS} ${RADIUS} 0 ${large} 1 ${x2} ${y2}`, head: `M${head(0.5)}L${x2} ${y2}L${head(-0.5)}` }
}

/** The three production engines as the loop they make: each one's work is what the next one runs on. */
export function HomeEngines() {
  const { items, loading, error, reload } = usePublished('engine', 12)
  const words = useWords()
  if (loading || error) return <PartStatus error={error} retry={reload} />
  if (!items.length) return null
  return (
    <section data-part="engines" id="engines" aria-labelledby="engines-title" className="py-20 lg:py-32">
      <div className="frame max-w-none">
        <PartHead id="engines-title" title={words('home.engines_heading')} intro={words('home.engines_intro')} link={{ to: '/work', label: words('home.engines_link') }} />
        <Loop engines={items} />
      </div>
    </section>
  )
}

function Loop({ engines }: { engines: ContentItem[] }) {
  const [chosen, setChosen] = useState(0)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const ring = useRef<HTMLDivElement>(null)
  const seen = useInView(ring)
  const still = useStill()
  const id = useId()
  const count = engines.length
  const engine = engines[chosen] ?? engines[0]!

  const move = (event: KeyboardEvent, index: number) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    const to = step ? (index + step + count) % count : event.key === 'Home' ? 0 : event.key === 'End' ? count - 1 : null
    if (to === null) return
    event.preventDefault()
    setChosen(to)
    tabs.current[to]?.focus()
  }

  return (
    <div className="mt-14 grid items-center gap-x-16 gap-y-12 lg:mt-20 lg:grid-cols-12">
      <div ref={ring} className="relative mx-auto aspect-square w-full max-w-[34rem] lg:col-span-6">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true" className="absolute inset-0 size-full overflow-visible">
          {engines.map((item, index) => {
            const { ring: path, head } = arcOf(index, count)
            const active = index === chosen
            return (
              <g key={item.id} fill="none" stroke={DYES[index % DYES.length]} strokeWidth={active ? 3 : 1.5} className="transition-[stroke-width] duration-500">
                <path d={path} />
                <path d={head} strokeLinejoin="miter" />
              </g>
            )
          })}
          {engines.map((item, index) => {
            const [x, y] = at(angleOf(index, count))
            return (
              <rect
                key={item.id}
                x={x - 9}
                y={y - 9}
                width={18}
                height={18}
                transform={`rotate(45 ${x} ${y})`}
                fill={index === chosen ? DYES[index % DYES.length] : 'var(--bg)'}
                stroke={DYES[index % DYES.length]}
                strokeWidth={2}
                className="transition-[fill] duration-500"
              />
            )
          })}
          {!still && (
            <g className="engine-orbit" style={{ animationPlayState: seen ? 'running' : 'paused' } as CSSProperties}>
              <circle cx={SIZE / 2} cy={SIZE / 2 - RADIUS} r={4} className="fill-ink" />
            </g>
          )}
        </svg>

        <div role="tablist" aria-orientation="horizontal" aria-labelledby="engines-title" className="absolute inset-0">
          {engines.map((item, index) => {
            // Inside the ring, a little in from each engine's mark, where no arc runs.
            // Hung from below the marks at the top, stood on top of those at the foot.
            const angle = angleOf(index, count)
            const [x, y] = at(angle, RADIUS * (Math.sin(angle) > 0 ? 0.58 : 0.7))
            const style = { left: `${(x / SIZE) * 100}%`, top: `${(y / SIZE) * 100}%`, translate: Math.sin(angle) > 0 ? '-50% -100%' : '-50% 0' }
            return (
              <button
                key={item.id}
                ref={(el) => {
                  tabs.current[index] = el
                }}
                id={`${id}-tab-${index}`}
                type="button"
                role="tab"
                aria-selected={index === chosen}
                aria-controls={`${id}-panel`}
                tabIndex={index === chosen ? 0 : -1}
                onClick={() => setChosen(index)}
                onKeyDown={(event) => move(event, index)}
                style={style}
                className="group absolute w-[10rem] max-w-[34%] px-1 py-1 text-center font-display text-[clamp(1.2rem,2vw,1.7rem)] leading-tight font-medium text-balance"
              >
                <span className={`underline decoration-1 underline-offset-[0.25em] transition-colors duration-300 group-hover:decoration-accent ${index === chosen ? 'decoration-accent' : 'decoration-transparent'}`}>{item.title}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${chosen}`} className="lg:col-span-6">
        <Detail key={engine.id} engine={engine} dye={DYES[chosen % DYES.length]!} />
      </div>
    </div>
  )
}

function Detail({ engine, dye }: { engine: ContentItem; dye: string }) {
  const words = useWords()
  const details = engine.details as Partial<EngineDetails>
  const purpose = details.purpose || engine.summary
  return (
    <div className="border-t-2 pt-6" style={{ borderColor: dye }}>
      <h3 dir="auto" className="text-[clamp(2.25rem,3.6vw,3.5rem)] leading-none">
        {engine.title}
      </h3>
      {purpose && <p className="mt-5 max-w-xl text-lg leading-relaxed">{purpose}</p>}
      {summaryBeside(engine, details.purpose) && <p className="mt-4 max-w-xl leading-relaxed text-muted">{engine.summary}</p>}
      {engine.is_sample && (
        <p className="mt-5">
          <SampleTag />
        </p>
      )}
      <div className="mt-8 grid gap-8 sm:grid-cols-2">
        {Boolean(details.institutions?.length) && (
          <div>
            <h4 className="text-sm font-semibold text-muted">{words('home.engine_institutions')}</h4>
            <List items={details.institutions!} className="mt-3" />
          </div>
        )}
        {Boolean(details.outputs?.length) && (
          <div>
            <h4 className="text-sm font-semibold text-muted">{words('home.engine_outputs')}</h4>
            <List items={details.outputs!} className="mt-3" />
          </div>
        )}
      </div>
      {details.metric && (
        <p className="mt-8 border-t pt-5">
          <span className="block text-sm font-semibold text-muted">{words('home.engine_metric')}</span>
          <span className="mt-1 block font-display text-2xl leading-snug">{details.metric}</span>
        </p>
      )}
    </div>
  )
}
