import type { Page } from '@playwright/test'
import { WEB } from '../support/env'
import { visit } from '../support/pages'
import { expect, test } from '../support/test'

interface Found {
  href: string
  name: string
}

/** Every link in the page, those in closed menus included, with the name a screen reader would give it. */
const linksOn = (page: Page): Promise<Found[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll('a')].map((link) => {
      const pictured = [...link.querySelectorAll('img[alt]')].map((image) => image.getAttribute('alt'))
      return { href: link.getAttribute('href') ?? '', name: [link.getAttribute('aria-label'), link.textContent, ...pictured].join(' ').trim() }
    }),
  )

/** What is wrong with an address that leaves the site. None of them is opened. */
function outsideProblem(href: string): string | null {
  if (href.startsWith('mailto:')) return /^mailto:[^\s@?]+@[^\s@?]+\.[a-z]{2,}(\?.*)?$/i.test(href) ? null : 'is not an email address'
  if (href.startsWith('tel:')) return /^tel:\+?\d{7,15}$/.test(href) ? null : 'is not a phone number'
  if (!href.startsWith('https://')) return 'does not start with https://'
  return new URL(href).hostname.includes('.') ? null : 'names no website'
}

test('every link on the site leads somewhere', async ({ page: first, context }) => {
  test.setTimeout(150_000)
  const problems: string[] = []
  const waiting = ['/']
  const asked = new Set(waiting)
  const files = new Set<string>()
  let seen = 0

  const read = async (page: Page, path: string) => {
    const { pathname, hash } = new URL(path, WEB)
    await visit(page, path)
    seen++
    if (await page.getByRole('heading', { level: 1, name: /This page fell apart/ }).count()) return void problems.push(`${path} is not there`)
    if (hash) {
      const target = page.locator(`[id="${decodeURIComponent(hash.slice(1))}"]`)
      await expect(target, `the place ${path} points to`).toBeVisible()
      await expect.soft(target, `${path} is brought into view`).toBeInViewport()
    }
    for (const { href, name } of await linksOn(page)) {
      if (!href) problems.push(`${path}: the link “${name}” leads nowhere`)
      if (!name) problems.push(`${path}: the link to ${href} has no name`)
      if (!href) continue
      const to = new URL(href, page.url())
      if (to.origin !== WEB) {
        const wrong = outsideProblem(href)
        if (wrong) problems.push(`${path}: ${href} ${wrong}`)
        continue
      }
      if (/^\/(uploads|images|api)\//.test(to.pathname)) {
        files.add(to.pathname)
        continue
      }
      const next = to.pathname + to.search + to.hash
      // The CMS is checked by its own tests. A place on the same page only has to exist.
      if (to.pathname.startsWith('/admin')) continue
      if (to.hash && to.pathname === pathname && next !== path && !asked.has(next)) {
        const place = decodeURIComponent(to.hash.slice(1))
        if (await page.locator(`[id="${place}"]`).count()) {
          asked.add(next)
          continue
        }
      }
      if (asked.has(next)) continue
      asked.add(next)
      waiting.push(next)
    }
  }

  const tabs = [first, await context.newPage(), await context.newPage()]
  let busy = 0
  await Promise.all(
    tabs.map(async (tab) => {
      while (waiting.length || busy) {
        const path = waiting.shift()
        if (!path) {
          await tab.waitForTimeout(50)
          continue
        }
        busy++
        try {
          await read(tab, path)
        } catch (error) {
          problems.push(`${path}: ${(error as Error).message.split('\n')[0]}`)
        }
        busy--
      }
    }),
  )
  for (const file of files) if (!(await context.request.get(file)).ok()) problems.push(`${file} is not there`)

  expect(problems).toEqual([])
  expect(seen, 'pages read').toBeGreaterThan(50)
})
