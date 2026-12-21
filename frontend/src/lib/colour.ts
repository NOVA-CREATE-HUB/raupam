import { contrast } from '../../../backend/src/shared/contrast'
import type { Theme } from './types'

export { contrast }

const HEX = /^#[0-9a-f]{6}$/i

/** Text that reads best on a colour: `preferred` while it is legible, otherwise near-black or white. */
function textOn(ground: string, preferred: string) {
  if (contrast(ground, preferred) >= 4.5) return preferred
  return contrast(ground, '#ffffff') >= contrast(ground, '#14100e') ? '#ffffff' : '#14100e'
}

const DISPLAY: Record<Theme['display_font'], string> = {
  cormorant: "'Cormorant Garamond', Georgia, serif",
  playfair: "'Playfair Fitted', Georgia, serif",
  lora: "'Lora Fitted', Georgia, serif",
  jakarta: "'Jakarta Fitted', system-ui, sans-serif",
}
const BODY: Record<Theme['body_font'], string> = {
  jakarta: "'Plus Jakarta Sans Variable', system-ui, sans-serif",
  inter: "'Inter Variable', system-ui, sans-serif",
  source: "'Source Sans Fitted', system-ui, sans-serif",
}

/**
 * The style rules for a theme saved in the CMS. They replace the values at the top of styles.css, which
 * explains the names. Anything that is not a colour or a known typeface is left out, so nothing else can get in.
 */
export function themeCss(theme: Theme): string {
  const colours = Object.fromEntries(Object.entries(theme).filter(([, value]) => HEX.test(value))) as Partial<Theme>
  const rule = (selector: string, values: Record<string, string | undefined>) =>
    `${selector}{${Object.entries(values)
      .filter(([, value]) => value)
      .map(([name, value]) => `--${name}:${value}`)
      .join(';')}}`

  const { accent, leaf, sun, dark_ink } = colours
  const onSun = sun && colours.ink && textOn(sun, colours.ink)
  const onLeaf = leaf && dark_ink && textOn(leaf, dark_ink)
  return (
    rule(':root', {
      'font-display': DISPLAY[theme.display_font],
      'font-body': BODY[theme.body_font],
      bg: colours.ground,
      surface: colours.surface,
      linen: colours.surface,
      ink: colours.ink,
      brown: colours.ink,
      muted: colours.muted,
      line: colours.line,
      accent,
      rust: accent,
      button: accent,
      'on-button': accent && textOn(accent, '#ffffff'),
      gold: colours.gold,
      sun,
      'on-sun': onSun,
      leaf,
      'on-leaf': onLeaf,
      'on-leaf-accent': leaf && sun && contrast(leaf, sun) >= 3 ? sun : onLeaf,
    }) +
    rule('.dark', {
      bg: colours.dark_ground,
      surface: colours.dark_surface,
      ink: dark_ink,
      muted: colours.dark_muted,
      line: colours.dark_line,
      accent: colours.dark_accent,
      orange: colours.dark_accent,
    })
  )
}
