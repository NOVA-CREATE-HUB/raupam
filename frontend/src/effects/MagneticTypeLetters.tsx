import { Fragment } from 'react'
import { fontsDeclared } from '../lib/theme'

/**
 * Text split into letters that can be moved one by one. Words stay whole when
 * the line wraps. Decorative: the parent gives screen readers the plain text.
 */
export function Letters({ text }: { text: string }) {
  return text.split(/\s+/).map((word, i) => (
    <Fragment key={i}>
      {i > 0 && ' '}
      <span data-word className="inline-block whitespace-nowrap">
        {Array.from(word).map((letter, j) => (
          <span key={j} data-letter className="inline-block">
            {letter}
          </span>
        ))}
      </span>
    </Fragment>
  ))
}

export const lettersIn = (root: HTMLElement) => Array.from(root.querySelectorAll<HTMLElement>('[data-letter]'))

/**
 * Letters in boxes of their own lose the font's kerning ("Af", "Di"), so it is
 * measured and put back as margins, in em so that it holds at every size.
 */
export function kernLetters(root: HTMLElement) {
  const context = document.createElement('canvas').getContext('2d')
  if (!context) return
  const style = getComputedStyle(root)
  context.font = `${style.fontStyle} ${style.fontWeight} 100px ${style.fontFamily}`
  // Any letter spacing turns ligatures off, as it does in the real text.
  context.letterSpacing = '0.01px'
  const width = (text: string) => context.measureText(text).width
  for (const word of root.querySelectorAll('[data-word]')) {
    lettersIn(word as HTMLElement).forEach((letter, i, all) => {
      const before = all[i - 1]?.textContent
      const own = letter.textContent ?? ''
      if (before) letter.style.marginLeft = `${((width(before + own) - width(before) - width(own)) / 100).toFixed(3)}em`
    })
  }
}

/** Resolves once the element's own font can be measured. */
export async function fontReady(element: HTMLElement) {
  await fontsDeclared()
  const style = getComputedStyle(element)
  await document.fonts.load(`${style.fontStyle} ${style.fontWeight} 40px ${style.fontFamily}`, element.textContent ?? '').catch(() => [])
}
