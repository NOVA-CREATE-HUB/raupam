import type { Page } from '@playwright/test'

type Made = Record<string, unknown>

/** Answers a list with items of the test's own, made from the first real one. Nothing is saved, so tests can run side by side. */
export async function withItems(page: Page, type: string, items: Made[]) {
  await page.route(`**/api/content?type=${type}&*`, async (route) => {
    const response = await route.fetch()
    const { items: [first] } = await response.json()
    const base = { sections: [], tags: [], categories: [], summary: '', body: '', image_url: '', image_alt: '', media_url: '', location: '', event_date: null, is_sample: false, pillar_id: null, published_at: '2026-11-02T09:00:00.000Z', created_at: '2026-11-02T09:00:00.000Z', updated_at: '2026-11-02T09:00:00.000Z', ...first }
    const made = items.map((item, i) => ({ ...base, type, id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, slug: `made-${i}`, ...item }))
    await route.fulfill({ response, json: { items: made, count: made.length } })
  })
}

/** Changes the settings one page is given. Nothing is saved, so other tests keep theirs. */
export async function withSettings(page: Page, change: (settings: any) => void) {
  await page.route('**/api/site-settings', async (route) => {
    const response = await route.fetch()
    const settings = await response.json()
    change(settings)
    await route.fulfill({ response, json: settings })
  })
}
