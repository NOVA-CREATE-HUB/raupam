import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { Band } from '../components/Cloth'
import { MagneticType } from '../effects/MagneticType'
import { useSettings, useWords } from '../lib/settings'
import { useHasContact } from './ContactWays'
import { Emblem, LockupLettering } from './Logo'
import { SiteNavLink } from './SiteHeader'
import { SiteNewsletter } from './SiteNewsletter'

const link = 'inline-flex min-h-11 items-center underline decoration-transparent underline-offset-8 transition-colors duration-300 hover:decoration-accent aria-[current=page]:decoration-accent'

/** Charcoal in both themes: `dark` switches the colour tokens for everything inside. */
export function SiteFooter() {
  const { brand, navigation, contact, social, features } = useSettings().settings
  const words = useWords()
  const hasContact = useHasContact()
  const news = features.newsletter
  const copyright = words('footer.copyright', { year: new Date().getFullYear(), name: brand.name })
  const staff = words('footer.staff_link')

  // The tagline fills one line on wide screens, however long it is.
  const fit = { '--wide': `${Math.min(8.7, 218 / brand.tagline.length)}vw`, '--narrow': `${Math.min(14.5, 420 / brand.tagline.length)}vw` } as CSSProperties

  return (
    <footer>
      <Band className="block" />
      <div className="dark relative overflow-x-clip bg-surface text-ink">
        <div className="frame max-w-none pt-16 lg:pt-20" style={fit}>
          <MagneticType text={brand.tagline} className="font-display text-[max(2rem,var(--narrow))] leading-[0.95] font-medium tracking-[-0.025em] text-balance lg:text-[max(2rem,var(--wide))]" />
        </div>

        <div className="frame mt-16 grid max-w-none gap-x-16 gap-y-14 lg:mt-24 lg:grid-cols-12">
          {news && (
            <div className="lg:col-span-5">
              <SiteNewsletter />
            </div>
          )}
          <nav aria-label="Footer" className={news ? (hasContact ? 'lg:col-span-3 lg:col-start-7' : 'lg:col-span-4 lg:col-start-9') : hasContact ? 'lg:col-span-6' : 'lg:col-span-12'}>
            <ul className={news ? `columns-2 gap-8 ${hasContact ? 'lg:columns-1' : ''}` : hasContact ? 'columns-2 gap-8' : 'flex flex-wrap gap-x-10'}>
              {navigation.items.map((item) => (
                <li key={item.label + item.href}>
                  <SiteNavLink item={item} className={link} />
                </li>
              ))}
            </ul>
          </nav>
          {hasContact && (
            <div className={news ? 'lg:col-span-3' : 'lg:col-span-4 lg:col-start-9'}>
              <address className="flex flex-col items-start not-italic">
                {contact.email && <a href={`mailto:${contact.email}`} className={`${link} wrap-anywhere`}>{contact.email}</a>}
                {contact.phone && <a href={`tel:${contact.phone.replace(/[^+\d]/g, '')}`} className={link}>{contact.phone}</a>}
                {contact.address && <span className="mt-2 whitespace-pre-line text-muted">{contact.address}</span>}
              </address>
              {social.links.length > 0 && (
                <ul className="mt-4 flex flex-wrap gap-x-6">
                  {social.links.map(({ label, url }) => (
                    <li key={url}>
                      <a href={url} rel="noreferrer" target="_blank" className={link}>
                        {label}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="frame mt-16 max-w-none lg:mt-24">
          <div className="flex flex-col gap-8 border-t py-8 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <Emblem width={160} className="w-16 shrink-0 p-1.5" />
              <LockupLettering className="w-52 sm:w-64" />
            </div>
            {(copyright || staff) && (
              <div className="flex flex-wrap items-center gap-x-8 text-sm text-muted">
                {copyright && <p>{copyright}</p>}
                {staff && (
                  <Link to="/admin" className={link}>
                    {staff}
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </footer>
  )
}
