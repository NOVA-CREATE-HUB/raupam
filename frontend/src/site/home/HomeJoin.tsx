import { ArrowRight } from 'lucide-react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { Band } from '../../components/Cloth'
import { useSettings, useWords } from '../../lib/settings'
import { PATHWAYS } from '../../../../backend/src/shared/kinds'

/** Words and lines in linen on the logo's green. `dark` makes the controls inside take light colours. */
const GREEN = { '--ink': 'var(--on-leaf)', '--accent': 'var(--on-leaf-accent)', '--line': 'rgb(244 239 230 / 0.28)' } as CSSProperties

/** The call to join: one line, then a way in for each pathway. */
export function HomeJoin() {
  const { join } = useSettings().settings
  const words = useWords()
  const intro = words('home.join_intro')
  const pathways = PATHWAYS.map((key) => ({ key, ...join.pathways?.[key] })).filter(({ label }) => label)

  return (
    <section data-part="join" aria-labelledby="join-title" style={GREEN} className="dark bg-leaf text-ink">
      <Band className="block" />
      <div className="frame grid max-w-none gap-x-10 gap-y-12 py-20 lg:grid-cols-12 lg:py-32">
        <div className="lg:col-span-5">
          <h2 id="join-title" className="text-[clamp(2.75rem,5.6vw,6.5rem)] leading-[0.95]">
            {words('home.join_heading')}
          </h2>
          {intro && <p className="mt-6 max-w-md text-lg text-ink/85">{intro}</p>}
        </div>
        {pathways.length > 0 && (
          <ul className="border-b lg:col-span-6 lg:col-start-7 lg:self-end">
            {pathways.map(({ key, label, description }) => (
              <li key={key} className="border-t">
                <Link to={`/join?path=${key}`} className="group grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 py-6">
                  <span className="font-display text-[1.75rem] leading-tight font-medium underline decoration-transparent decoration-1 underline-offset-[0.2em] transition-colors duration-300 group-hover:decoration-accent sm:text-3xl">
                    {label}
                  </span>
                  <ArrowRight size={22} strokeWidth={1.5} aria-hidden="true" className="row-span-2 transition-transform duration-300 group-hover:translate-x-1" />
                  {description && <span className="max-w-lg text-[0.9375rem] text-ink/85">{description}</span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
