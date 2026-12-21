import type { ThemeColour } from '../../lib/types'

/** Measured from the supplied logo. The same as defaultSettings.theme in backend/src/services/settings.ts. */
export const LOGO_COLOURS: Record<ThemeColour, string> = {
  ground: '#f4efe6',
  surface: '#faf7f2',
  ink: '#2c0605',
  muted: '#6b4a42',
  line: '#e2d5c5',
  accent: '#ab421c',
  dark_ground: '#1a0403',
  dark_surface: '#3a0d0a',
  dark_ink: '#f4efe6',
  dark_muted: '#c4aa9e',
  dark_line: '#4a211a',
  dark_accent: '#e37c03',
  gold: '#e1b44b',
  sun: '#fbab05',
  leaf: '#2b6332',
}
