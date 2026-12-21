import type { Locator, Page } from '@playwright/test'
import { visit } from '../support/pages'
import { expect, test, unique } from '../support/test'

const formOf = (page: Page) => page.getByRole('main').locator('form')
/** The choices are drawn as buttons, with the real control hidden inside its words. */
const choose = (form: Locator, words: string) => form.getByText(words, { exact: true }).click()
const send = (form: Locator) => form.getByRole('button', { name: 'Send', exact: true })

/** Counts what the page posts, to show that a refused form sends nothing. */
function countPosts(page: Page) {
  const posts = { sent: 0 }
  page.on('request', (request) => {
    if (request.method() === 'POST') posts.sent++
  })
  return posts
}

/** What every pathway asks for. */
async function fillCommon(form: Locator, { name, email, message }: { name: string; email: string; message: string }) {
  await form.getByLabel('Full name', { exact: true }).fill(name)
  await form.getByLabel('Email', { exact: true }).fill(email)
  await form.getByLabel('Country').fill('Ghana')
  await form.getByLabel('Your message').fill(message)
  await form.getByLabel(/^I agree that RAU-PAM may keep what I send/).check()
}

/** Opens somebody's message in the CMS. Opening it is what marks it read. */
async function openMessage(admin: Page, name: string) {
  await admin.goto('/admin/messages')
  await admin.getByRole('searchbox', { name: 'Search messages' }).fill(name)
  await admin.getByRole('button', { name: new RegExp(`Unread, ${name}`) }).click()
  return admin.getByRole('article', { name: `Message from ${name}` })
}

const person = (words: string) => {
  const name = unique(words)
  return { name, email: `${name.split(' ').pop()}@example.com`, message: unique('I would like to take part') }
}

test('the join form says what is missing and sends nothing', async ({ page }) => {
  const posts = countPosts(page)
  await visit(page, '/join?path=policy')
  const form = formOf(page)

  await send(form).click()
  await expect(form.getByText('Choose what you are asking for')).toBeVisible()
  await expect(form.getByLabel('Full name')).toHaveAccessibleDescription('Tell us your name')
  await expect(form.getByLabel('Email', { exact: true })).toHaveAccessibleDescription('Enter your email address, so that we can reply')
  await expect(form.getByLabel('Country')).toHaveAccessibleDescription('Tell us which country you live in')
  await expect(form.getByLabel('Your message')).toHaveAccessibleDescription('Write a short message')
  await expect(form.getByLabel(/^I agree that RAU-PAM may keep/)).toHaveAccessibleDescription('Tick the box to let us keep your details and reply')
  await expect(form.getByRole('radio').first()).toBeFocused()

  await choose(form, 'Partnership')
  await form.getByLabel('Organisation').fill('Accra Policy Forum')
  await fillCommon(form, { name: 'Ama Mensah', email: 'ama@', message: 'We would like to work together.' })
  await form.getByLabel('Phone (optional)').fill('12345')
  await send(form).click()
  await expect(form.getByLabel('Email', { exact: true })).toBeFocused()
  await expect(form.getByLabel('Email', { exact: true })).toHaveAccessibleDescription('Enter an email address like name@example.com')
  await expect(form.getByLabel('Phone (optional)')).toHaveAccessibleDescription('Enter a number like +233 24 123 4567 or 024 123 4567')
  await expect(form.getByLabel('Full name')).toHaveAttribute('aria-invalid', 'false')
  expect(posts.sent).toBe(0)
})

test('choosing a way to join turns the page into its form, and back', async ({ page }) => {
  await visit(page, '/join')
  const main = page.getByRole('main')
  await expect(page.getByRole('heading', { level: 1, name: 'There is a place for you in the mandate.' })).toBeVisible()
  await expect(main.locator('form')).toHaveCount(0)
  const picture = main.getByRole('figure').getByRole('img').first()
  const chapter = await picture.getAttribute('src')

  // Pointing at another option shows its picture before anything is chosen.
  const fund = main.getByRole('link', { name: /^Register interest in the Cooperative Fund/ })
  await fund.hover()
  await expect(picture).not.toHaveAttribute('src', chapter!)
  await fund.click()
  await expect(page).toHaveURL('/join?path=fund')
  const chosen = page.getByRole('heading', { level: 1, name: 'You chose Register interest in the Cooperative Fund' })
  await expect(chosen).toBeFocused()
  await expect(chosen).toBeInViewport()
  await expect(main.getByRole('heading', { name: 'Now fill in this form' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Find a chapter' })).toHaveCount(0)

  // The main answer is said back at the top, and what was typed survives a change of mind.
  await choose(formOf(page), 'Venture Studio')
  await expect(main.getByRole('listitem').filter({ hasText: 'Venture Studio' })).toBeVisible()
  await formOf(page).getByLabel('Full name', { exact: true }).fill('Ama Mensah')
  await main.getByRole('link', { name: 'Choose a different way to join' }).click()
  await expect(page).toHaveURL('/join')
  await expect(main.locator('form')).toHaveCount(0)
  await main.getByRole('link', { name: /^Join a campus or high-school chapter/ }).click()
  await expect(formOf(page).getByLabel('Full name', { exact: true })).toHaveValue('Ama Mensah')
  await choose(formOf(page), 'High school')
  await expect(formOf(page).getByLabel('Your high school')).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'There is a place for you in the mandate.' })).toBeVisible()
})

test('a request adds a strip to the cloth and arrives in the CMS', async ({ page, openAs, call }) => {
  const ama = person('Ama Mensah')
  const strips = async () => (await (await call(null, 'GET', '/cloth')).json()).total as number
  const before = await strips()
  await visit(page, '/join')
  // The cloth belongs to the thanks, not to the list of options.
  const cloth = page.getByRole('img', { name: /woven cloth/ })
  await expect(cloth).toHaveCount(0)

  await page.getByRole('main').getByRole('link', { name: /^Join a campus or high-school chapter/ }).click()
  const form = formOf(page)
  // The address follows the choice, so that it can be shared.
  await expect(page).toHaveURL('/join?path=chapter')
  await choose(form, 'Undergraduate')
  await form.getByLabel('Your university or college').fill('University of Ghana, Legon')
  await fillCommon(form, ama)
  await form.getByLabel('Phone (optional)').fill('024 123 4567')
  await form.getByLabel('Yes, confirm to this number by SMS').check()
  await send(form).click()

  await expect(page.getByRole('heading', { name: /^Thank you, Ama\./ })).toBeFocused()
  await expect(cloth).toBeVisible()
  await expect(page.getByText(/strips? so far\. Every message adds one/)).toBeVisible()
  expect(await strips()).toBeGreaterThan(before)

  const admin = await openAs('admin')
  const opened = await openMessage(admin, ama.name)
  await expect(opened).toContainText(ama.message)
  await expect(opened.getByText('Chapter', { exact: true })).toBeVisible()
  await expect(opened).toContainText('University of Ghana, Legon')
  await expect(opened).toContainText('18 or over')
  await expect(opened.getByRole('link', { name: ama.email })).toBeVisible()
  await expect(opened.getByRole('link', { name: '+233241234567' })).toBeVisible()
  await expect(opened).toContainText('Yes, they agreed to texts')
  await expect(opened.getByText('Read', { exact: true })).toBeVisible()
})

/** The other three pathways: the link that opens each, its own questions, and what the CMS then shows. */
const PATHWAYS = [
  {
    path: 'academy',
    label: 'Apply to the Leadership Academy',
    tag: 'Leadership Academy',
    fill: async (form: Locator) => {
      await choose(form, 'Policy and law')
      await form.getByLabel('Your current stage').selectOption({ index: 2 })
    },
    shown: ['Policy and law', 'Technical & Professional Competence'],
  },
  {
    path: 'fund',
    label: 'Register interest in the Cooperative Fund',
    tag: 'Cooperative Fund',
    fill: async (form: Locator) => {
      await expect(form.getByText('Registering interest is not an offer of investment and no money is collected on this site.')).toBeVisible()
      // Nothing asks for a sum or a way to pay.
      await expect(form.getByLabel(/amount|how much|payment|card|bank|account/i)).toHaveCount(0)
      await expect(form.getByRole('spinbutton')).toHaveCount(0)
      await choose(form, 'Diaspora Capital Network')
      await choose(form, 'Venture Studio')
    },
    shown: ['Diaspora Capital Network, Venture Studio'],
  },
  {
    path: 'policy',
    label: 'Policy, partnership or press',
    tag: 'Policy, partnership or press',
    fill: async (form: Locator) => {
      await choose(form, 'Media accreditation')
      await form.getByLabel('Organisation').fill('Accra Policy Forum')
    },
    shown: ['Accra Policy Forum', 'Media accreditation'],
  },
]

for (const { path, label, tag, fill, shown } of PATHWAYS) {
  test(`the ${path} pathway arrives in Messages with its tag`, async ({ page, openAs }) => {
    const kojo = person('Kojo Asante')
    await visit(page, `/join?path=${path}`)
    const form = formOf(page)
    await expect(page.getByRole('heading', { level: 1, name: `You chose ${label}` })).toBeVisible()
    await fill(form)
    await fillCommon(form, kojo)
    await send(form).click()
    await expect(page.getByRole('heading', { name: /^Thank you, Kojo\./ })).toBeVisible()

    const admin = await openAs('admin')
    await admin.goto('/admin/messages')
    const row = admin.getByRole('button', { name: new RegExp(kojo.name) })
    await admin.getByLabel('Pathway').selectOption('Chapter')
    await admin.getByRole('searchbox', { name: 'Search messages' }).fill(kojo.name)
    await expect(admin.getByText('No message fits that search.')).toBeVisible()
    await admin.getByLabel('Pathway').selectOption(tag)
    await expect(row).toContainText(tag)
    const opened = await openMessage(admin, kojo.name)
    await expect(opened.getByText(tag, { exact: true }).first()).toBeVisible()
    for (const answer of [...shown, 'Ghana', kojo.message]) await expect(opened).toContainText(answer)
  })
}

test.describe('someone under 18', () => {
  test('cannot send the form until a parent or guardian has agreed', async ({ page, openAs }) => {
    const posts = countPosts(page)
    const abena = person('Abena Owusu')
    await visit(page, '/join?path=chapter')
    const form = formOf(page)
    await choose(form, 'High school')
    await form.getByLabel('Your high school').fill('Achimota School')
    await expect(form.getByLabel(/^Also email me news/)).toBeVisible()
    await form.getByLabel('Phone (optional)').fill('024 123 4567')
    await expect(form.getByLabel('Yes, confirm to this number by SMS')).toBeVisible()

    await form.getByLabel('I am under 18').check()
    // No news and no texts are offered to them.
    await expect(form.getByLabel(/^Also email me news/)).toHaveCount(0)
    await expect(form.getByLabel('Yes, confirm to this number by SMS')).toHaveCount(0)
    await fillCommon(form, abena)

    await send(form).click()
    const guardian = form.getByLabel('Parent or guardian’s full name')
    const agreed = form.getByLabel(/^My parent or guardian knows/)
    await expect(guardian).toBeFocused()
    await expect(guardian).toHaveAccessibleDescription('Give the full name of a parent or guardian')
    await expect(form.getByLabel('Parent or guardian’s email')).toHaveAccessibleDescription('Give an email address for your parent or guardian')
    await expect(agreed).toHaveAccessibleDescription('A parent or guardian has to agree before you can join')

    await guardian.fill('Esi Owusu')
    await form.getByLabel('Parent or guardian’s email').fill('esi.owusu@example.com')
    await send(form).click()
    await expect(agreed).toBeFocused()
    await expect(form.getByText('A parent or guardian has to agree before you can join')).toBeVisible()
    expect(posts.sent, 'requests sent without the guardian’s agreement').toBe(0)

    await agreed.check()
    await send(form).click()
    await expect(page.getByRole('heading', { name: /^Thank you, Abena\./ })).toBeVisible()
    expect(posts.sent).toBe(1)

    const admin = await openAs('admin')
    const opened = await openMessage(admin, abena.name)
    await expect(opened.getByText('Under 18', { exact: true }).first()).toBeVisible()
    const block = opened.getByRole('region', { name: 'Under 18: parent or guardian' })
    await expect(block).toContainText('Esi Owusu')
    await expect(block).toContainText('The applicant confirmed their guardian agrees')
  })

  test('is refused by the server too without that agreement, and never signed up for news', async ({ call }) => {
    const email = `${unique('young').replace(' ', '')}@example.com`
    const words = {
      pathway: 'chapter', full_name: 'Yaw Darko', email, country: 'Ghana', message: 'I would like to join.', consent: true, newsletter: true,
      school: 'Prempeh College', level: 'high_school', under_18: true, guardian_name: 'Akua Darko', guardian_email: 'akua@example.com', guardian_consent: false,
    }
    const refused = await call(null, 'POST', '/submissions', words)
    expect(refused.status()).toBe(400)
    expect(Object.keys((await refused.json()).fields)).toEqual(['guardian_consent'])
    expect((await call(null, 'POST', '/submissions', { ...words, guardian_consent: true })).status()).toBe(201)
    const listed = async () => (await (await call('admin', 'GET', `/subscribers?q=${email}`)).json()).count
    expect(await listed()).toBe(0)
    // Nor through the form in the footer, which answers as it does to everybody.
    expect((await call(null, 'POST', '/newsletter', { email, consent: true })).ok()).toBe(true)
    expect(await listed()).toBe(0)
  })
})

test('the Cooperative Fund takes no amount, even straight through the API', async ({ call }) => {
  const words = { pathway: 'fund', full_name: 'Kwame Boadu', email: 'kwame@example.com', country: 'Ghana', message: 'I am interested.', consent: true, interests: ['venture_studio'] }
  expect((await call(null, 'POST', '/submissions', { ...words, amount: 500 })).status()).toBe(400)
})
