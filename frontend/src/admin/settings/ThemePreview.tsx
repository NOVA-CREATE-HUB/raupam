import type { CSSProperties } from 'react'
import { contrast } from '../../lib/colour'
import { useSettings } from '../../lib/settings'
import type { Theme, ThemeColour } from '../../lib/types'
import { LOGO_COLOURS } from './themeDefaults'

/** A colour that is only half typed is passed over until it is whole. */
export const whole = (theme: Theme, name: ThemeColour) => (/^#[0-9a-f]{6}$/i.test(theme[name]) ? theme[name] : LOGO_COLOURS[name])

/** The stacks and files that lib/colour.ts and lib/theme.ts use on the site. */
export const DISPLAY_FONTS: Record<Theme['display_font'], { name: string; stack: string }> = {
  cormorant: { name: 'Cormorant Garamond', stack: "'Cormorant Garamond', Georgia, serif" },
  playfair: { name: 'Playfair Display', stack: "'Playfair Fitted', Georgia, serif" },
  lora: { name: 'Lora', stack: "'Lora Fitted', Georgia, serif" },
  jakarta: { name: 'Plus Jakarta Sans', stack: "'Jakarta Fitted', system-ui, sans-serif" },
}
export const BODY_FONTS: Record<Theme['body_font'], { name: string; stack: string }> = {
  jakarta: { name: 'Plus Jakarta Sans', stack: "'Plus Jakarta Sans Variable', system-ui, sans-serif" },
  inter: { name: 'Inter', stack: "'Inter Variable', system-ui, sans-serif" },
  source: { name: 'Source Sans 3', stack: "'Source Sans 3 Variable', system-ui, sans-serif" },
}

/** Announces every typeface on offer. The browser only fetches the ones a sample uses. */
export const declareFonts = () =>
  Promise.allSettled([
    import('../../fonts/playfair.css'),
    import('../../fonts/lora.css'),
    import('../../fonts/jakarta.css'),
    import('@fontsource-variable/inter/index.css'),
    import('@fontsource-variable/source-sans-3/index.css'),
  ])

/** A small piece of the site in the colours and fonts being chosen. It sets the site's own colour variables, so the usual classes work inside it. */
export function ThemePreview({ theme, dark = false }: { theme: Theme; dark?: boolean }) {
  const { brand, hero, navigation } = useSettings().settings
  const pick = (name: 'ground' | 'surface' | 'ink' | 'muted' | 'line' | 'accent') => whole(theme, dark ? `dark_${name}` : name)
  const accent = whole(theme, 'accent')
  const style = {
    '--bg': pick('ground'),
    '--surface': pick('surface'),
    '--ink': pick('ink'),
    '--muted': pick('muted'),
    '--line': pick('line'),
    '--accent': pick('accent'),
    '--gold': whole(theme, 'gold'),
    '--button': accent,
    '--on-button': contrast(accent, '#ffffff') >= 4.5 ? '#ffffff' : '#14100e',
    '--font-display': DISPLAY_FONTS[theme.display_font].stack,
    fontFamily: BODY_FONTS[theme.body_font].stack,
  } as CSSProperties
  return (
    <figure aria-label={dark ? 'How dark looks' : 'How light looks'} style={style} className="overflow-hidden rounded-md border bg-bg text-ink">
      <div className="flex items-center justify-between gap-3 border-b px-4 py-2.5">
        <span className="font-display text-lg leading-none font-semibold">{brand.name}</span>
        <span className="text-xs underline decoration-accent decoration-2 underline-offset-4">{navigation.items[0]?.label}</span>
      </div>
      <div className="px-4 pt-5 pb-4">
        <p className="font-display text-3xl leading-none font-medium text-balance">{hero.headline}</p>
        <p className="mt-2.5 line-clamp-2 text-xs text-muted">{hero.subtitle}</p>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="bg-button px-3.5 py-2 text-xs font-semibold text-on-button">{hero.primary_label}</span>
          {hero.secondary_label && <span className="text-xs font-semibold text-accent">{hero.secondary_label}</span>}
        </div>
      </div>
      <div className="m-4 mt-0 border-l border-gold bg-surface px-3 py-2.5">
        <p className="text-xs font-semibold">A panel</p>
        <p className="text-xs text-muted">Forms and boxes sit on this colour.</p>
      </div>
    </figure>
  )
}
