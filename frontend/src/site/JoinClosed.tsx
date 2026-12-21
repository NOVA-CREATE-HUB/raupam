import { Band, Cloth, type Thread } from '../components/Cloth'
import { ButtonLink } from '../components/ui/Button'
import { useSettings, useWords } from '../lib/settings'
import { useApi } from '../lib/useApi'
import { ContactWays, useHasContact } from './ContactWays'

/** Stands in for the form while it is switched off: the ways to reach the organisation, and the cloth so far. */
export function JoinClosed({ as: Heading = 'h2' }: { as?: 'h1' | 'h2' }) {
  const { brand } = useSettings().settings
  const words = useWords()
  const hasContact = useHasContact()
  const { data } = useApi<{ total: number; threads: Thread[] }>('/cloth')
  const threads = data?.threads ?? []
  const page = Heading === 'h1'

  if (!hasContact && !threads.length && !page) return null
  return (
    <section id="join" aria-labelledby="join-heading" className={`frame py-16 md:py-28 ${page ? 'min-h-[60svh]' : ''}`}>
      <div className="grid items-start gap-x-16 gap-y-12 lg:grid-cols-2 xl:gap-x-24">
        <Heading id="join-heading" className={`text-[clamp(2.75rem,7vw,7rem)] leading-[0.92] wrap-anywhere ${hasContact ? '' : 'lg:col-span-2'}`}>
          {page ? words('join.title') : hasContact ? words('join.contact_heading') : brand.tagline}
        </Heading>
        {hasContact && <ContactWays className="lg:pt-4" />}
        {threads.length > 0 && (
          <div className="lg:col-span-2">
            <Band className="block" />
            <Cloth threads={threads} className="block h-56 sm:h-72" label={words('join.cloth_label', { strips: words(threads.length === 1 ? 'join.strips_one' : 'join.strips_many', { count: threads.length }) })} />
            <Band className="block" />
          </div>
        )}
        {page && !hasContact && !threads.length && (
          <div>
            <ButtonLink to="/">{words('missing.button')}</ButtonLink>
          </div>
        )}
      </div>
    </section>
  )
}
