import { expect, test } from '../support/test'

test.describe('dropdowns drawn by the site', () => {
  test.use({ role: 'admin' })

  test('open and choose with the mouse, inside a panel that scrolls by itself', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 760 })
    await page.goto('/admin/content/new?type=story')
    const type = page.getByLabel('Type', { exact: true })
    await type.click()
    const list = page.getByRole('listbox')
    await expect(list).toBeVisible()
    await expect(type).toHaveAttribute('aria-expanded', 'true')
    await list.getByRole('option', { name: 'Policy blueprint' }).click()
    await expect(list).toHaveCount(0)
    await expect(type).toHaveValue('policy_blueprint')
    await expect(type).toBeFocused()
    // It counts as a change like any other.
    await expect(page.getByText(/Unsaved|Not saved/).first()).toBeVisible()

    await type.click()
    await page.getByRole('heading', { name: 'Where it belongs' }).click()
    await expect(list).toHaveCount(0)

    // The wheel over the panel moves the panel, to its very end and past it, and never the page.
    const panel = page.getByRole('group', { name: 'Settings' }).locator('xpath=..')
    await panel.hover()
    const top = () => panel.evaluate((element) => element.scrollTop)
    for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 400)
    expect(await panel.evaluate((element) => element.getBoundingClientRect().bottom <= innerHeight), 'the whole panel is in view').toBe(true)
    await expect.poll(() => panel.evaluate((element) => Math.ceil(element.scrollTop + element.clientHeight) >= element.scrollHeight - 1)).toBe(true)
    expect(await top()).toBeGreaterThan(100)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    // No scroll bar takes room at the side of the window.
    expect(await page.evaluate(() => innerWidth - document.documentElement.clientWidth)).toBe(0)
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollbarWidth)).toBe('none')
  })

  test('work with the keyboard alone', async ({ page }) => {
    await page.goto('/admin/content/new?type=story')
    const type = page.getByLabel('Type', { exact: true })
    const list = page.getByRole('listbox')
    await type.selectOption('note')
    await type.focus()
    await page.keyboard.press('Enter')
    await expect(list.getByRole('option', { name: 'Note' })).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('Home')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Escape')
    await expect(list).toHaveCount(0)
    await expect(type).toHaveValue('note')
    await page.keyboard.press('Space')
    await page.keyboard.type('cong')
    await page.keyboard.press('Enter')
    await expect(type).toHaveValue('congress_news')
    await expect(type).toBeFocused()
  })

  test('filter a list', async ({ page }) => {
    await page.goto('/admin/content?type=story')
    const filter = page.getByRole('combobox').first()
    await filter.click()
    await page.getByRole('listbox').getByRole('option').nth(1).click()
    await expect(page.getByRole('listbox')).toHaveCount(0)
    await expect(filter).not.toHaveValue('')
  })
})

test('a dropdown on the website has the same list', async ({ page }) => {
  await page.goto('/join?path=academy')
  const stage = page.getByLabel('Your current stage')
  await stage.click()
  await page.getByRole('listbox').getByRole('option').nth(2).click()
  await expect(stage).not.toHaveValue('')
})
