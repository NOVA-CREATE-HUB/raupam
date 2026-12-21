import type { Locator, Page } from '@playwright/test'
import { visit } from '../support/pages'
import { expect, test, unique } from '../support/test'

const formOf = (page: Page) => page.getByRole('main').locator('form')
const send = (form: Locator) => form.getByRole('button', { name: 'Send', exact: true }).click()
const says = (field: Locator, words: string) => expect(field).toHaveAccessibleDescription(words)

async function fillCommon(form: Locator, email = 'ama@example.com') {
  await form.getByLabel('Full name', { exact: true }).fill('Ama Mensah')
  await form.getByLabel('Email', { exact: true }).fill(email)
  await form.getByLabel('Country').fill('Ghana')
  await form.getByLabel('Your message').fill('I would like to take part.')
  await form.getByLabel(/^I agree that RAU-PAM may keep/).check()
}

/** Each pathway's main question: every answer can be chosen and is said back at the top of the sheet. */
const QUESTIONS = {
  chapter: ['High school', 'Undergraduate', 'Postgraduate'],
  academy: ['Statecraft', 'Technology and data', 'Economics and ventures', 'Policy and law', 'Culture and media'],
  fund: ['Cooperative Fund', 'Diaspora Capital Network', 'Venture Studio'],
  policy: ['Model law', 'Policy advisory', 'Media accreditation', 'Partnership'],
}
for (const [path, answers] of Object.entries(QUESTIONS)) {
  test(`every answer of the ${path} form can be chosen, by mouse and by keyboard`, async ({ page }) => {
    await visit(page, `/join?path=${path}`)
    const form = formOf(page)
    const chosen = page.locator('header ul[aria-live=polite] li')
    const several = path === 'fund'
    for (const [i, answer] of answers.entries()) {
      await form.getByText(answer, { exact: true }).click()
      await expect(chosen).toHaveText(several ? answers.slice(0, i + 1) : [answer])
    }
    if (several) {
      await page.keyboard.press('Space')
      await expect(chosen).toHaveText(answers.slice(0, -1))
      return
    }
    await page.keyboard.press('ArrowRight')
    await expect(chosen).toHaveText([answers[0]!])
  })
}

test('every stage of the Academy can be chosen, and the first line is no answer', async ({ page }) => {
  await visit(page, '/join?path=academy')
  const form = formOf(page)
  const stage = form.getByLabel('Your current stage')
  const options = await stage.locator('option').allTextContents()
  expect(options.length).toBe(7)
  for (const option of options.slice(1)) {
    await stage.selectOption(option)
    await expect(stage).toHaveValue(option)
  }
  await stage.selectOption('')
  await form.getByText('Statecraft', { exact: true }).click()
  await fillCommon(form)
  await send(form)
  await expect(stage).toBeFocused()
  await says(stage, 'Tell us where you are now')
})

test('what is too short or too long is refused at its own field', async ({ page }) => {
  await visit(page, '/join?path=chapter')
  const form = formOf(page)
  await send(form)
  const cases = [
    ['Full name', 'A', 'Tell us your name'],
    ['Full name', 'A'.repeat(121), 'Use 120 characters or fewer'],
    ['Country', 'G', 'Tell us which country you live in'],
    ['Country', 'G'.repeat(81), 'Use 80 characters or fewer'],
    ['School or campus', 'S'.repeat(161), 'Use 160 characters or fewer'],
    ['Your message', 'Hi', 'Write a short message'],
    ['Your message', 'H'.repeat(4001), 'Use 4,000 characters or fewer'],
    ['Email', 'ama@example', 'Enter an email address like name@example.com'],
    ['Phone (optional)', '020 000', 'Enter a number like +233 24 123 4567 or 024 123 4567'],
  ] as const
  for (const [label, words, problem] of cases) {
    const field = form.getByLabel(label, { exact: true })
    await field.fill(words)
    await field.blur()
    await says(field, problem)
  }
  // A field put right stops complaining at once.
  await form.getByLabel('Email', { exact: true }).fill('ama@example.com')
  await expect(form.getByLabel('Email', { exact: true })).toHaveAttribute('aria-invalid', 'false')
  for (const number of ['+233 24 123 4567', '024 123 4567', '00233241234567', '+1 (202) 555-0143']) {
    await form.getByLabel('Phone (optional)').fill(number)
    await expect(form.getByLabel('Phone (optional)')).toHaveAttribute('aria-invalid', 'false')
  }
})

test('a press is not lost when the field that was left turns out to be wrong', async ({ page }) => {
  await visit(page, '/join?path=chapter')
  const form = formOf(page)
  await form.getByLabel('I am under 18').check()
  await form.getByLabel('Parent or guardian’s email').fill('esi@example')
  const agreed = form.getByLabel(/^My parent or guardian knows/)
  await agreed.scrollIntoViewIfNeeded()
  await page.evaluate(() => Promise.all(document.getAnimations().filter((one) => one.effect?.getComputedTiming().endTime !== Infinity).map((one) => one.finished)))
  const { x, y, width, height } = (await agreed.boundingBox())!
  await page.mouse.move(x + width / 2, y + height / 2)
  await page.mouse.down()
  // As long as a finger or a mouse button usually stays down.
  await page.waitForTimeout(120)
  await page.mouse.up()
  await expect(agreed).toBeChecked()
  await says(form.getByLabel('Parent or guardian’s email'), 'Enter an email address like name@example.com')
})

test('a guardian cannot have the address of the applicant', async ({ page }) => {
  await visit(page, '/join?path=chapter')
  const form = formOf(page)
  await form.getByText('High school', { exact: true }).click()
  await form.getByLabel('Your high school').fill('Achimota School')
  await form.getByLabel('I am under 18').check()
  await fillCommon(form)
  await form.getByLabel('Parent or guardian’s full name').fill('Esi Mensah')
  const guardian = form.getByLabel('Parent or guardian’s email')
  await guardian.fill('AMA@example.com')
  await form.getByLabel(/^My parent or guardian knows/).check()
  await send(form)
  await expect(guardian).toBeFocused()
  await says(guardian, 'Use your parent or guardian’s own address, not yours')
  // Unticking the box takes the questions away, and they no longer stand in the way.
  await form.getByLabel('I am under 18').uncheck()
  await expect(guardian).toHaveCount(0)
})

test('the form is sent once however often the button is pressed, and another can be started', async ({ page, call }) => {
  const email = `${unique('once').replace(' ', '')}@example.com`
  let posts = 0
  await page.route('**/api/submissions', async (route) => {
    posts++
    await new Promise((later) => setTimeout(later, 400))
    await route.continue()
  })
  await visit(page, '/join?path=fund')
  const form = formOf(page)
  await form.getByText('Venture Studio', { exact: true }).click()
  await fillCommon(form, email)
  await form.getByLabel(/^Also email me news/).check()
  const button = form.getByRole('button', { name: 'Send', exact: true })
  await button.dblclick()
  await expect(button).toBeDisabled()
  await expect(page.getByRole('heading', { name: /^Thank you, Ama\./ })).toBeFocused()
  await expect(page.getByRole('main')).toContainText(email)
  expect(posts).toBe(1)
  // Ticking the news box put the address on the list.
  expect((await (await call('admin', 'GET', `/subscribers?q=${email}`)).json()).count).toBe(1)

  await page.getByRole('button', { name: 'Send another request' }).click()
  await expect(page).toHaveURL('/join')
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await page.getByRole('main').getByRole('link', { name: /^Policy, partnership/ }).click()
  await expect(form.getByLabel('Full name', { exact: true })).toHaveValue('')
  await expect(form.getByLabel(/^I agree that/)).not.toBeChecked()
  expect(posts).toBe(1)
})

test('after the thanks, Back and the menu both leave them', async ({ page }) => {
  await visit(page, '/join')
  const open = () => page.getByRole('main').getByRole('link', { name: /^Policy, partnership/ }).click()
  const thanks = page.getByRole('heading', { name: /^Thank you, Ama\./ })
  const fill = async () => {
    await formOf(page).getByText('Partnership', { exact: true }).click()
    await formOf(page).getByLabel('Organisation').fill('Accra Policy Forum')
    await fillCommon(formOf(page))
    await send(formOf(page))
    await expect(thanks).toBeVisible()
  }
  await open()
  await fill()
  await page.goBack()
  await expect(thanks).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'There is a place for you in the mandate.' })).toBeVisible()
  await open()
  await fill()
  await page.getByRole('banner').getByRole('link', { name: 'Join', exact: true }).click()
  await expect(page).toHaveURL('/join')
  await expect(thanks).toHaveCount(0)
})

test('an unknown pathway in the address shows the four ways to join', async ({ page }) => {
  await visit(page, '/join?path=nothing')
  await expect(page.getByRole('heading', { name: 'There is a place for you in the mandate.' })).toBeVisible()
  await expect(formOf(page)).toHaveCount(0)
})

for (const [name, email, consent, problems] of [
  ['no address', '', true, ['Enter an email address, such as ama@example.com.']],
  ['half an address', 'ama@example', true, ['Enter an email address, such as ama@example.com.']],
  ['no consent', 'ama@example.com', false, ['Tick the box so we know you want these emails.']],
  ['nothing at all', '', false, ['Enter an email address, such as ama@example.com.', 'Tick the box so we know you want these emails.']],
] as const) {
  test(`the newsletter form with ${name} is not sent`, async ({ page }) => {
    let posts = 0
    page.on('request', (request) => request.method() === 'POST' && posts++)
    await visit(page, '/privacy')
    const news = page.getByRole('region', { name: 'News by email' })
    await news.getByLabel('Email address').fill(email)
    if (consent) await news.getByLabel(/^Email me news/).check()
    await news.getByLabel('Email address').press('Enter')
    for (const problem of problems) await expect(news.getByText(problem)).toBeVisible()
    await expect(email && email.includes('.com') ? news.getByLabel(/^Email me news/) : news.getByLabel('Email address')).toBeFocused()
    expect(posts).toBe(0)
  })
}
