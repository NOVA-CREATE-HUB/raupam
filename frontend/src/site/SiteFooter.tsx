import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { Band } from '../components/Cloth'
import { MagneticType } from '../effects/MagneticType'
import { useStill } from '../lib/motion'
import { useSettings, useWords } from '../lib/settings'
import { askAboutCookies } from '../lib/consent'
import { useHasContact } from './ContactWays'
import { Emblem } from './Logo'
import { SiteNavLink } from './SiteHeader'
import { SiteNewsletter } from './SiteNewsletter'

const link = 'inline-flex min-h-11 items-center lg:min-h-9 underline decoration-transparent underline-offset-8 transition-colors duration-300 hover:decoration-accent aria-[current=page]:decoration-accent'

// Every part of the footer draws in together. Only the tagline is scaled; the rest is space closing up.
const SETTLE = 'duration-[1100ms] ease-[cubic-bezier(0.5,0,0.1,1)]'

/** False while the footer is on its way in, then true from the moment it has the reader's attention until it has left the window. */
function useSettled(moving: boolean) {
  const footer = useRef<HTMLElement>(null)
  const [settled, setSettled] = useState(!moving)
  useEffect(() => {
    setSettled(!moving)
    if (!moving) return
    // Growing back happens out of sight, below the window, so nothing on the page moves.
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry!.isIntersecting) setSettled(false)
      else if (entry!.intersectionRatio > 0.98) setSettled(true)
    }, { threshold: [0, 0.99] })
    const reached = new IntersectionObserver(([entry]) => entry!.isIntersecting && setSettled(true), { rootMargin: '0px 0px -55% 0px' })
    seen.observe(footer.current!)
    reached.observe(footer.current!)
    return () => {
      seen.disconnect()
      reached.disconnect()
    }
  }, [moving])
  return { footer, settled }
}

/** The tagline, drawn smaller once the footer has settled. The space it gives up is its own height, which depends on how it wraps. */
function Tagline({ text }: { text: string }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => box.current?.style.setProperty('--height', `${entry!.contentRect.height}px`))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])
  return (
    <div
      ref={box}
      className={`origin-top-left transition-[transform,margin] ${SETTLE} [--to:0.8] group-data-[settled=true]:mb-[calc(var(--height,0px)*(var(--to)-1))] group-data-[settled=true]:[transform:scale(var(--to))] lg:[--to:0.68]`}
    >
      <MagneticType text={text} className="font-display text-[max(1.75rem,var(--narrow))] leading-[0.95] font-medium tracking-[-0.025em] text-balance lg:text-[max(2rem,var(--wide))]" />
    </div>
  )
}

/** Charcoal in both themes: `dark` switches the colour tokens for everything inside. */
export function SiteFooter() {
  const { brand, navigation, contact, social, features } = useSettings().settings
  const words = useWords()
  const hasContact = useHasContact()
  const still = useStill()
  const { footer, settled } = useSettled(features.footer && !still)
  const news = features.newsletter
  const copyright = words('footer.copyright', { year: new Date().getFullYear(), name: brand.name })
  const staff = words('footer.staff_link')
  const privacy = words('footer.privacy_link')

  // Every section, the way to join and the Constitution, each once. The Constitution goes by its name here, wherever it stands.
  const constitution = { label: words('footer.constitution_link'), href: words('footer.constitution_path') }
  const sections = [...navigation.items, { label: navigation.cta_label, href: navigation.cta_href }, constitution]
    .filter((item, index, all) => all.findIndex(({ href }) => href === item.href) === index)
    .map((item) => (item.href === constitution.href ? constitution : item))
    .filter(({ label }) => label)

  // The tagline keeps to one line on wide screens, however long it is.
  const fit = { '--wide': `${Math.min(5.6, 140 / brand.tagline.length)}vw`, '--narrow': `${Math.min(10.5, 304 / brand.tagline.length)}vw` } as CSSProperties

  return (
    <footer ref={footer} data-settled={settled} className="group">
      <Band className="block" />
      <div className="dark relative overflow-x-clip bg-surface text-ink">
        <div className={`frame max-w-none pt-12 transition-[padding] ${SETTLE} group-data-[settled=true]:pt-8 lg:pt-16 lg:group-data-[settled=true]:pt-9`} style={fit}>
          {brand.tagline && <Tagline text={brand.tagline} />}
          {brand.motto && <p className={`mt-4 font-display text-[clamp(1.1rem,1.4vw,1.4rem)] leading-snug text-balance text-muted italic transition-[margin] ${SETTLE} group-data-[settled=true]:mt-3 lg:mt-5`}>{brand.motto}</p>}
        </div>

        <div className={`frame mt-12 grid max-w-none gap-x-16 gap-y-10 text-sm transition-[margin,gap] ${SETTLE} group-data-[settled=true]:mt-7 group-data-[settled=true]:gap-y-6 lg:mt-16 lg:grid-cols-12 lg:group-data-[settled=true]:mt-8`}>
          {news && (
            <div className="lg:col-span-5">
              <SiteNewsletter />
            </div>
          )}
          <nav aria-label={words('footer.sections_label')} className={news ? (hasContact ? 'lg:col-span-3 lg:col-start-7' : 'lg:col-span-4 lg:col-start-9') : hasContact ? 'lg:col-span-6' : 'lg:col-span-12'}>
            <ul className={news ? `columns-2 gap-8 ${hasContact ? 'lg:columns-1' : ''}` : hasContact ? 'columns-2 gap-8' : 'flex flex-wrap gap-x-10'}>
              {sections.map((item) => (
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
                  {social.links.map(({ label, url }, index) => (
                    <li key={index}>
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

        <div className={`frame mt-12 max-w-none transition-[margin] ${SETTLE} group-data-[settled=true]:mt-6 lg:mt-16 lg:group-data-[settled=true]:mt-6`}>
          <div className={`flex flex-col gap-x-8 gap-y-4 border-t py-6 transition-[padding,gap] ${SETTLE} group-data-[settled=true]:gap-y-2 group-data-[settled=true]:py-4 lg:flex-row lg:items-center lg:justify-between`}>
            <div className="flex items-center gap-3 sm:gap-4">
              {brand.logo_url ? (
                <img src={brand.logo_url} alt="" loading="lazy" className="h-12 w-auto max-w-32 shrink-0 bg-ink object-contain p-1.5" />
              ) : (
                <Emblem width={480} className={`w-14 shrink-0 transition-[width] ${SETTLE} group-data-[settled=true]:w-12 md:w-18 md:group-data-[settled=true]:w-14`} />
              )}
              <div className="min-w-0">
                <p className="font-display text-[clamp(0.8rem,3.75vw,1.25rem)] leading-tight">{brand.full_name}</p>
                {brand.strapline && <p className="mt-0.5 text-xs leading-tight text-muted lg:line-clamp-2">{brand.strapline}</p>}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 text-xs text-muted sm:gap-x-8">
              {copyright && <p className="min-h-11 content-center">{copyright}</p>}
              {privacy && (
                <Link to={words('footer.privacy_path')} className={link}>
                  {privacy}
                </Link>
              )}
              {features.cookie_banner && words('cookies.footer_link') && (
                <button type="button" onClick={askAboutCookies} className={link}>
                  {words('cookies.footer_link')}
                </button>
              )}
              {staff && (
                <Link to="/admin" className={link}>
                  {staff}
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
