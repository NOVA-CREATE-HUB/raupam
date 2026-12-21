import { motion } from 'framer-motion'
import { useEffect, useState, type CSSProperties } from 'react'
import { ButtonLink } from '../components/ui/Button'
import { BeforeAfter } from '../effects/BeforeAfter'
import { useSettings } from '../lib/settings'

const art = (name: string) => ({
  src: `/images/derived/${name}-1600.webp`,
  srcSet: [640, 1024, 1600].map((width) => `/images/derived/${name}-${width}.webp ${width}w`).join(', '),
})
const mural = art('mural')
const sketch = art('sketch')

const ease = [0.22, 1, 0.36, 1] as const

/** "African unity, in love." becomes two halves that arrive from opposite sides, like the two figures. */
function halves(headline: string): [string, string] | null {
  const comma = headline.indexOf(',')
  return headline.length <= 28 && comma > 0 && comma < headline.length - 1 ? [headline.slice(0, comma + 1), headline.slice(comma + 1).trim()] : null
}

const MURAL_RATIO = 1600 / 1097

/** Width over height of a picture chosen in the CMS, held between a tall landscape and a wide one so the hero keeps its shape. */
function useRatio(url: string) {
  const [ratio, setRatio] = useState(MURAL_RATIO)
  useEffect(() => {
    if (!url) return
    const image = new Image()
    image.onload = () => setRatio(Math.min(2.1, Math.max(1.2, image.naturalWidth / image.naturalHeight)))
    image.src = url
    return () => {
      image.onload = null
    }
  }, [url])
  return url ? ratio : MURAL_RATIO
}

/** Stops narrow columns from splitting "Pan-African" at its hyphen. */
const keepHyphens = (text: string) => text.replace(/(\w)-(?=\w)/g, '$1-\u2060')

/**
 * Arranged like the emblem: words on the left, actions on the right, and the
 * artwork held between them. Its height follows the window, so it stays in view.
 */
export function HomeHero() {
  const { hero } = useSettings().settings
  const pair = halves(hero.headline)
  const ratio = useRatio(hero.image_url)
  // The comparison has a row of labels under it; the words line up with the picture, not the labels.
  const level = hero.image_url ? '' : 'xl:mb-12'

  return (
    <section className="pt-6 pb-16 md:pt-8 lg:pb-20">
      <div className="frame max-w-none">
        {pair ? (
          <h1 className="text-[clamp(3.4rem,16.4vw,7rem)] leading-[0.88] tracking-[-0.035em] md:flex md:justify-between md:text-[9.9vw] md:whitespace-nowrap">
            <motion.span className="block" initial={{ opacity: 0, x: '-6%' }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 1.1, ease }}>
              {pair[0]}{' '}
            </motion.span>
            <motion.span className="block text-right" initial={{ opacity: 0, x: '6%' }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 1.1, ease }}>
              {pair[1]}
            </motion.span>
          </h1>
        ) : (
          <h1 className={`mx-auto max-w-[18ch] text-center leading-[0.92] tracking-[-0.03em] ${hero.headline.length <= 60 ? 'text-[clamp(2.75rem,6.4vw,9rem)]' : 'text-[clamp(2.25rem,4.4vw,6rem)]'}`}>{hero.headline}</h1>
        )}
      </div>

      <div style={{ '--ratio': ratio } as CSSProperties} className="mt-7 grid gap-y-8 md:mt-9 md:grid-cols-2 md:gap-x-10 md:px-[clamp(1.25rem,4.5vw,5rem)] xl:grid-cols-[1fr_minmax(0,max(38rem,min(62vw,calc((100svh-9vw-15.5rem)*var(--ratio)))))_1fr] xl:items-end">
        <div className="md:col-span-2 xl:col-span-1 xl:col-start-2 xl:row-start-1">
          <BeforeAfter
            className="max-md:[&>div:last-child]:px-5"
            {...(hero.image_url
              ? { before: '', after: hero.image_url, width: Math.round(ratio * 1000), height: 1000 }
              : { before: sketch.src, beforeSrcSet: sketch.srcSet, after: mural.src, afterSrcSet: mural.srcSet, sizes: '(min-width: 1280px) 62vw, 100vw' })}
            alt={hero.image_alt}
            beforeLabel="Chalk sketch"
            afterLabel="Finished mural"
          />
        </div>
        <div className={`max-w-md px-5 md:px-0 xl:col-start-1 xl:row-start-1 ${level}`}>
          <p className="text-lg leading-relaxed xl:text-base 2xl:text-lg">{keepHyphens(hero.subtitle)}</p>
          {hero.mission && <p className="mt-5 border-t border-gold pt-5 font-display text-2xl leading-snug">{hero.mission}</p>}
        </div>
        <div className={`flex flex-col gap-3 px-5 sm:flex-row sm:items-start md:justify-end md:px-0 xl:col-start-3 xl:row-start-1 ${level} xl:flex-col xl:items-stretch 2xl:ml-auto 2xl:w-60`}>
          <ButtonLink to={hero.primary_href}>{hero.primary_label}</ButtonLink>
          {hero.secondary_label && (
            <ButtonLink to={hero.secondary_href} variant="outline">
              {hero.secondary_label}
            </ButtonLink>
          )}
        </div>
      </div>
    </section>
  )
}
