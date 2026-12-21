import type { CSSProperties } from 'react'
import { PATHWAYS, type Pathway } from '../../../../backend/src/shared/kinds'
import { useSettings } from '../../lib/settings'

/** Only shown while the settings have not been saved with pathways yet. The CMS wording replaces them. */
const FALLBACK: Record<Pathway, { label: string; description: string }> = {
  chapter: { label: 'Join a campus or high-school chapter', description: '' },
  academy: { label: 'Apply to the Leadership Academy', description: '' },
  fund: { label: 'Register interest in the Cooperative Fund', description: '' },
  policy: { label: 'Policy, partnership or press', description: '' },
}

const tone = (ground: string, words: string) => ({ '--tone': `var(--${ground})`, '--on-tone': `var(--${words})` }) as CSSProperties

/** Each pathway has a colour of its own, which its page, its form and its choices share. */
const TONES: Record<Pathway, CSSProperties> = {
  chapter: tone('leaf', 'on-leaf'),
  academy: tone('sun', 'on-sun'),
  fund: tone('button', 'on-button'),
  policy: tone('ink', 'bg'),
}

/** The part of each supplied photograph that has to stay in view, however the page is shaped. */
const FOCUS: Record<Pathway, string> = { chapter: '66% 30%', academy: '70% 40%', fund: '62% 45%', policy: '80% 35%' }

/** How far each supplied photograph moves in once its form is open, so that its subject stands clear of the form. */
const NEAR: Record<Pathway, number> = { chapter: 1.14, academy: 1.22, fund: 1.25, policy: 1.08 }

/** The four pathways in order, with the wording and pictures saved in Settings. */
export function usePathways() {
  const { join, pictures } = useSettings().settings
  return PATHWAYS.map((key, position) => {
    const saved = join.pathways?.[key]
    const own = pictures[`join_${key}_url`]
    const supplied = `/images/derived/join-${key}`
    return {
      key,
      position,
      tone: TONES[key],
      label: saved?.label || FALLBACK[key].label,
      description: saved?.description ?? FALLBACK[key].description,
      picture: {
        src: own || `${supplied}-1920.webp`,
        srcSet: own ? undefined : `${supplied}-800.webp 800w, ${supplied}-1920.webp 1920w`,
        // It fills the page, and is cropped at the sides on a tall screen.
        sizes: '(min-width: 64rem) 100vw, 150vw',
        focus: own ? '50% 50%' : FOCUS[key],
        near: own ? 1 : NEAR[key],
        alt: pictures[`join_${key}_alt`],
        credit: pictures[`join_${key}_credit`],
      },
    }
  })
}

export type PathwayOption = ReturnType<typeof usePathways>[number]
