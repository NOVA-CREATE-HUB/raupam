import AxeBuilder from '@axe-core/playwright'
import { expect, type Locator, type Page } from '@playwright/test'
import { SECTIONS_PAGE } from './env'

/** Every kind of public page, using the sample content that a new database starts with. */
export const PUBLIC_PAGES = [
  ['home', '/'],
  ['about', '/about'],
  ['constitution', '/constitution'],
  ['our work, pillars', '/work'],
  ['our work, economic engine', '/work?tab=economy'],
  ['our work, training', '/work?tab=training'],
  ['our work, rituals', '/work?tab=rituals'],
  ['a pillar', '/work/pillars/food-land-systems'],
  ['programmes', '/programmes'],
  ['a programme', '/programmes/leadership-academy'],
  ['publications', '/publications'],
  ['a publication', '/publications/reading-the-emblem'],
  ['library, canon', '/library'],
  ['library, films', '/library?tab=film'],
  ['library, mural', '/library?tab=mural'],
  ['an open library work', '/library/one-grip'],
  ['join', '/join'],
  ['join, chapter', '/join?path=chapter'],
  ['join, academy', '/join?path=academy'],
  ['join, fund', '/join?path=fund'],
  ['join, policy', '/join?path=policy'],
  ['privacy', '/privacy'],
  ['a page made of sections', SECTIONS_PAGE],
  ['unsubscribe', '/unsubscribe?token=00000000-0000-4000-8000-000000000000'],
  // Two levels deep, so that no page is asked for and no request is refused.
  ['not found', '/no/such/page'],
] as const

export const THEMES = ['light', 'dark'] as const

/** Opens a page and waits until its data has arrived. */
export async function visit(page: Page, path: string) {
  await page.goto(path)
  await expect(page.locator('h1')).toBeAttached()
  await expect(page.locator('main [aria-busy=true], main [aria-label=Loading]')).toHaveCount(0)
}

/** Scrolls to the end, and along any strip that scrolls sideways, so that pictures load and entrances play. Waits for both. */
export async function readThrough(page: Page) {
  await page.evaluate(async () => {
    const frame = () => new Promise(requestAnimationFrame)
    for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) {
      window.scrollTo({ top: y, behavior: 'instant' })
      await frame()
      await frame()
    }
    for (const strip of document.querySelectorAll('main *')) {
      if (strip.scrollWidth <= strip.clientWidth || !/auto|scroll/.test(getComputedStyle(strip).overflowX)) continue
      strip.scrollIntoView({ block: 'center', behavior: 'instant' })
      for (let x = 0; x < strip.scrollWidth; x += strip.clientWidth / 2) {
        strip.scrollTo({ left: x, behavior: 'instant' })
        await frame()
        await frame()
      }
      strip.scrollTo({ left: 0, behavior: 'instant' })
    }
    window.scrollTo({ top: 0, behavior: 'instant' })
  })
  const pending = () =>
    page.evaluate(() => {
      const pictures = [...document.images].filter((image) => image.checkVisibility() && !(image.complete && image.naturalWidth))
      const faded = [...document.querySelectorAll<HTMLElement>('[style*=opacity]')].filter(
        (element) => !element.closest('[aria-hidden=true]') && Number(getComputedStyle(element).opacity) < 1,
      )
      return [
        ...pictures.map((image) => `picture not loaded: ${image.currentSrc || image.src}`),
        ...faded.map((element) => `still fading in: ${element.textContent?.slice(0, 60)}`),
      ]
    })
  await expect.poll(pending, 'pictures that did not load and content that never appeared').toEqual([])
}

/**
 * Anything that sticks out of the window. `main` clips its sides, so an overflow there would not make a scrollbar.
 * What sits in a smaller box that crops or scrolls (a picture strip) is judged by that box.
 */
export const sidewaysProblems = (page: Page) =>
  page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement
    const found = scrollWidth > clientWidth ? [`the page is ${scrollWidth}px wide in a ${clientWidth}px window`] : []
    const boxOf = (element: HTMLElement) => {
      let box = element
      for (let up = element.parentElement; up && up !== document.body && up.localName !== 'main'; up = up.parentElement) {
        if (getComputedStyle(up).overflowX !== 'visible') box = up
      }
      return box
    }
    for (const element of document.querySelectorAll<HTMLElement>('h1, h2, h3, p, li, a, button, input, textarea, select, img, dd, dt')) {
      if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || element.closest('[aria-hidden=true], .sr-only')) continue
      const { left, right, width } = boxOf(element).getBoundingClientRect()
      if (width > 0 && (left < -1 || right > clientWidth + 1))
        found.push(`<${element.localName}> "${(element.textContent || element.getAttribute('alt') || '').trim().slice(0, 40)}" runs from ${Math.round(left)} to ${Math.round(right)}`)
    }
    return found
  })

/** WCAG 2.1 A and AA, as readable lines. */
export async function axeProblems(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  return violations.flatMap(({ id, nodes }) =>
    nodes.map(({ target, any, all, none }) => `${id}: ${target.join(' ')} (${[...any, ...all, ...none].map((check) => check.message).join('; ')})`),
  )
}

/** Moves with the Tab key, as a keyboard user has to, until the control has focus. */
export async function tabTo(page: Page, target: Locator, limit = 60) {
  for (let i = 0; i < limit; i++) {
    await page.keyboard.press('Tab')
    if (await target.evaluate((element) => element === document.activeElement)) return
  }
  throw new Error(`Tab did not reach ${target} in ${limit} presses`)
}

/** Whether focus is inside the element. A modal dialog may also hand it to the browser's own buttons. */
export const holdsFocus = (dialog: Locator) =>
  dialog.evaluate((element) => element.contains(document.activeElement) || document.activeElement === document.body)

/** How many animation frames the page asks for while 30 of them go by. */
export async function framesAskedFor(page: Page): Promise<number> {
  return page.evaluate(async () => {
    const native = Window.prototype.requestAnimationFrame ?? window.requestAnimationFrame
    let asked = 0
    window.requestAnimationFrame = (callback) => {
      asked++
      return native.call(window, callback)
    }
    for (let i = 0; i < 30; i++) await new Promise((next) => native.call(window, next))
    window.requestAnimationFrame = native
    return asked
  })
}
