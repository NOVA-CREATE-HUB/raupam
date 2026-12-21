import { Band } from '../components/Cloth'
import { Markdown } from '../components/Markdown'
import { Reveal } from '../components/Reveal'
import { ButtonLink } from '../components/ui/Button'
import type { Section } from '../lib/types'
import { GalleryRows } from './GalleryRows'

type Of<K extends Section['kind']> = Extract<Section, { kind: K }>

/** The ready-made blocks an editor can add to a page. */
export function ItemSections({ sections }: { sections: Section[] }) {
  return sections.map((section, i) => {
    const filled = withoutBlanks(section)
    return filled && <Block key={i} section={filled} />
  })
}

/** Leaves out rows that were never filled in, and the whole block when nothing in it was. */
function withoutBlanks(section: Section): Section | null {
  switch (section.kind) {
    case 'features': {
      const items = section.items.filter(({ title, body }) => title || body)
      return section.heading || items.length ? { ...section, items } : null
    }
    case 'testimonials': {
      const items = section.items.filter(({ quote }) => quote)
      return items.length ? { ...section, items } : null
    }
    case 'gallery': {
      const images = section.images.filter(({ url }) => url)
      return images.length ? { ...section, images } : null
    }
    case 'cta':
      return section.heading || section.body || (section.label && section.href) ? section : null
    default:
      return section.heading || section.body || section.image_url ? section : null
  }
}

function Block({ section }: { section: Section }) {
  switch (section.kind) {
    case 'hero':
      return <Hero {...section} />
    case 'text_image':
      return <TextImage {...section} />
    case 'features':
      return <Features {...section} />
    case 'testimonials':
      return <Testimonials {...section} />
    case 'cta':
      return <CallToAction {...section} />
    case 'gallery':
      return <Pictures {...section} />
  }
}

const heading = 'text-4xl md:text-6xl'

/** The dark room: always deep brown, whichever theme is on. */
function Hero({ heading: title, body, image_url, image_alt }: Of<'hero'>) {
  return (
    <section className="dark my-20 bg-surface text-ink md:my-28">
      <div className={`grid items-stretch ${image_url ? 'lg:grid-cols-2' : ''}`}>
        <div className="frame flex flex-col justify-end gap-6 py-14 md:py-20 lg:min-h-[38rem]">
          <Reveal>
            {title && <h2 className={`max-w-4xl leading-[0.95] ${image_url ? 'text-5xl md:text-7xl' : 'text-5xl md:text-8xl'}`}>{title}</h2>}
            {body && <Markdown className="not-first:mt-6 max-w-lg text-lg text-muted">{body}</Markdown>}
          </Reveal>
        </div>
        {image_url && (
          <div className="relative max-lg:order-first">
            <img src={image_url} alt={image_alt} loading="lazy" className="w-full object-cover max-lg:max-h-[70vh] lg:absolute lg:inset-0 lg:h-full" />
          </div>
        )}
      </div>
    </section>
  )
}

function TextImage({ heading: title, body, image_url, image_alt, image_side }: Of<'text_image'>) {
  const left = image_side === 'left'
  return (
    <section className="frame my-20 grid items-center gap-x-12 gap-y-8 md:my-28 lg:grid-cols-12">
      {image_url && (
        <Reveal className={`lg:col-span-6 lg:row-start-1 ${left ? '' : 'lg:col-start-7'}`}>
          <img src={image_url} alt={image_alt} loading="lazy" className="h-auto max-h-[85vh] w-auto max-w-full" />
        </Reveal>
      )}
      <Reveal className={`lg:col-span-5 lg:row-start-1 ${left && image_url ? 'lg:col-start-8' : 'lg:col-start-1'}`}>
        {title && <h2 className={heading}>{title}</h2>}
        {body && <Markdown className="not-first:mt-6 max-w-[58ch] text-lg">{body}</Markdown>}
      </Reveal>
    </section>
  )
}

/** A list to read down, with the heading staying in view beside it on wide screens. */
function Features({ heading: title, items }: Of<'features'>) {
  return (
    <section className="frame my-20 grid gap-x-12 gap-y-10 md:my-28 lg:grid-cols-12">
      {title && <h2 className={`${heading} lg:sticky lg:top-32 lg:col-span-5 lg:self-start`}>{title}</h2>}
      <dl className="lg:col-span-6 lg:col-start-7">
        {items.map((item, i) => (
          <Reveal key={i} className="parted py-8 first:border-t-0 first:bg-none first:pt-0 last:pb-0">
            {item.title && <dt className="font-display text-3xl leading-tight">{item.title}</dt>}
            {item.body && (
              <dd>
                <Markdown className={`max-w-[56ch] text-muted ${item.title ? 'mt-3' : ''}`}>{item.body}</Markdown>
              </dd>
            )}
          </Reveal>
        ))}
      </dl>
    </section>
  )
}

/** The first quote speaks loudest; the others answer from the other side. */
function Testimonials({ heading: title, items }: Of<'testimonials'>) {
  return (
    <section className="frame my-20 md:my-28">
      {title && <h2 className="text-2xl text-muted md:text-3xl">{title}</h2>}
      <div className="mt-8 grid gap-x-12 gap-y-14 lg:grid-cols-12">
        {items.map(({ quote, name, role }, i) => (
          <Reveal key={i} className={i === 0 ? 'lg:col-span-9' : i % 2 ? 'lg:col-span-5 lg:col-start-3' : 'lg:col-span-5'}>
            <figure className="border-l border-gold pl-6 md:pl-10">
              <blockquote className={`font-display leading-[1.12] text-balance italic ${i === 0 ? 'text-4xl md:text-6xl' : 'text-2xl md:text-3xl'}`}>{quote}</blockquote>
              {(name || role) && (
                <figcaption className="mt-5 text-sm">
                  {name && <span className="font-semibold">{name}</span>}
                  {role && <span className="text-muted">{name && ', '}{role}</span>}
                </figcaption>
              )}
            </figure>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

function CallToAction({ heading: title, body, label, href }: Of<'cta'>) {
  return (
    <section className="my-20 bg-surface last:mb-0 md:my-28 md:last:mb-0">
      <Band className="block" />
      <div className="frame flex flex-col items-start gap-8 py-16 md:py-24 lg:flex-row lg:items-end lg:justify-between lg:gap-16">
        <div className="max-w-3xl">
          {title && <h2 className="text-5xl leading-[0.95] md:text-7xl">{title}</h2>}
          {body && <Markdown className="not-first:mt-6 max-w-[56ch] text-lg text-muted">{body}</Markdown>}
        </div>
        {label && href && (
          <ButtonLink to={href} className="shrink-0">
            {label}
          </ButtonLink>
        )}
      </div>
    </section>
  )
}

function Pictures({ heading: title, images }: Of<'gallery'>) {
  return (
    <section className="frame my-20 md:my-28">
      {title && <h2 className={`mb-10 md:mb-14 ${heading}`}>{title}</h2>}
      <GalleryRows works={images.map(({ url, alt }, i) => ({ key: `${url}-${i}`, url, alt }))} />
    </section>
  )
}
