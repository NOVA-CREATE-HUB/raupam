import { ButtonLink } from '../components/ui/Button'
import { GravityHeadline } from '../effects/GravityHeadline'
import { useSettings } from '../lib/settings'
import { usePageMeta } from '../lib/usePageMeta'
import { SiteNavLink } from './SiteHeader'

export default function NotFoundPage() {
  const { navigation } = useSettings().settings
  usePageMeta('Page not found')
  return (
    <div className="frame flex min-h-[calc(100svh-4.5rem)] flex-col justify-between gap-16 py-16">
      <GravityHeadline as="h1" fallen="This page fell apart." risen="The rest still holds." className="text-[clamp(3.25rem,10vw,12rem)] leading-[0.92] tracking-[-0.03em]" />
      <div className="grid gap-8 border-t pt-8 lg:grid-cols-2">
        <div>
          <p className="max-w-md text-lg">There is nothing at this address. It may have moved, or the link may have a typing mistake in it.</p>
          <ButtonLink to="/" className="mt-6">
            Go to the home page
          </ButtonLink>
        </div>
        <nav aria-label="Other pages" className="flex flex-wrap content-start gap-x-8">
          {navigation.items.map((item) => (
            <SiteNavLink key={item.label + item.href} item={item} className="inline-flex min-h-12 items-center font-display text-3xl font-medium underline decoration-line decoration-1 underline-offset-8 transition-colors hover:decoration-accent" />
          ))}
        </nav>
      </div>
    </div>
  )
}
