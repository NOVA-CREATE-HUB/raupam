import { ButtonLink } from '../components/ui/Button'
import { GravityHeadline } from '../effects/GravityHeadline'
import { useSettings, useWords } from '../lib/settings'
import { usePageMeta } from '../lib/usePageMeta'
import { SiteNavLink } from './SiteHeader'

export default function NotFoundPage() {
  const { navigation } = useSettings().settings
  const words = useWords()
  usePageMeta(words('missing.title'))
  const fallen = words('missing.fallen')
  const risen = words('missing.risen')
  const size = Math.max(fallen.length, risen.length) <= 32 ? 'text-[clamp(3.25rem,10vw,12rem)]' : 'text-[clamp(2.4rem,5.6vw,7rem)]'
  return (
    <div className="frame flex min-h-[calc(100svh-4.5rem)] flex-col justify-between gap-16 py-16">
      <GravityHeadline as="h1" fallen={fallen} risen={risen} className={`${size} leading-[0.92] tracking-[-0.03em] wrap-anywhere`} />
      <div className="grid gap-8 border-t pt-8 lg:grid-cols-2">
        <div>
          <p className="max-w-md text-lg">{words('missing.text')}</p>
          <ButtonLink to="/" className="mt-6">
            {words('missing.button')}
          </ButtonLink>
        </div>
        <nav aria-label={words('missing.nav_label')} className="flex flex-wrap content-start gap-x-8">
          {navigation.items.map((item) => (
            <SiteNavLink key={item.label + item.href} item={item} className="inline-flex min-h-12 items-center font-display text-3xl font-medium underline decoration-line decoration-1 underline-offset-8 transition-colors hover:decoration-accent" />
          ))}
        </nav>
      </div>
    </div>
  )
}
