import type { APIResponse, Page } from '@playwright/test'
import { expect } from './test'

type Call = (role: 'super_admin' | 'admin' | 'editor' | null, method: string, path: string, data?: unknown) => Promise<APIResponse>

export interface Item {
  id: string
  slug: string
  title: string
  status: string
}

/** Adds content through the API, for tests that start from something already written. */
export async function addContent(call: Call, fields: object, role: 'admin' | 'editor' = 'admin'): Promise<Item> {
  const response = await call(role, 'POST', '/content', { type: 'story', summary: 'Written by a test.', ...fields })
  expect(response.status(), await response.text()).toBe(201)
  return response.json()
}

/** Finds one item in the content list by its title and opens its actions. */
export async function openActions(page: Page, title: string) {
  await page.getByRole('searchbox', { name: 'Search titles and summaries' }).fill(title)
  await page.getByRole('button', { name: `Actions for ${title}`, exact: true }).click()
  return page.getByRole('menu', { name: `Actions for ${title}`, exact: true })
}

/** Chooses from the editor's "More actions" menu. */
export async function chooseAction(page: Page, name: string) {
  await page.getByRole('button', { name: 'More actions' }).click()
  await page.getByRole('menuitem', { name, exact: true }).click()
}

/** The short notes that appear after an action. */
export const toast = (page: Page, text: string | RegExp) => page.locator('[aria-live=polite]').getByText(text)

/** Opens one section of the settings. */
export async function openSettings(page: Page, section: string) {
  await page.goto(`/admin/settings?section=${section}`)
  await expect(page.getByRole('heading', { level: 2 })).toBeVisible()
}

/** Saves the open section and waits until the CMS says so. */
export async function saveSettings(page: Page, name: string) {
  await page.getByRole('button', { name: `Save ${name}`, exact: true }).click()
  await expect(page.getByText('Saved. The site shows it now.').or(page.getByText('Saved.', { exact: true })).filter({ visible: true })).toBeVisible()
}
