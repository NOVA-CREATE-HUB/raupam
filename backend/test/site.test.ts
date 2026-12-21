import assert from 'node:assert/strict'
import { before, describe, it } from 'node:test'
import { describePage, excerpt, renderPage } from '../src/site.js'
import { createLocalStore, openLocalDatabase } from '../src/store/local.js'
import { seed } from '../src/store/seed.js'
import type { Store } from '../src/store/types.js'

const TEMPLATE = `<head><!--meta--><title>old</title><!--/meta-->
<link rel="icon" type="image/png" href="/favicon-32.png" /><link rel="apple-touch-icon" href="/favicon-180.png" /></head>`

let store: Store
before(async () => {
  store = createLocalStore(await openLocalDatabase())
  await seed(store)
})

describe('page details', () => {
  it('gives the right status for each address', async () => {
    const expected: Record<string, number> = {
      '/': 200, '/publications': 200, '/about': 200, '/work': 200, '/library': 200, '/unsubscribe': 200, '/admin/content': 200,
      '/constitution': 200, '/privacy': 200, '/programmes/leadership-academy': 200, '/work/pillars/food-land-systems': 200,
      '/publications/state-of-africa-report': 200, '/library/one-grip': 200,
      '/host-two-chairs': 404, '/programmes/two-chairs': 404, '/publications/leadership-academy': 404, '/programmes/one-song-each': 404,
      '/programmes/walk-to-the-wall': 404, '/work/ideology-production': 404, '/nope': 404, '/administrator': 404,
    }
    for (const [path, status] of Object.entries(expected)) assert.equal((await describePage(store, path)).status, status, path)
  })

  it('describes a page built from sections', async () => {
    await store.insert('content_items', {
      slug: 'built', type: 'page', status: 'published', title: 'Built',
      sections: [{ kind: 'hero', heading: 'Hi', body: 'Some **bold** words and [a link](/join).', image_url: '/images/x.webp', image_alt: 'x' }],
    })
    const meta = await describePage(store, '/built')
    assert.equal(meta.description, 'Some bold words and a link.')
    assert.equal(meta.image, '/images/x.webp')
  })

  it('describes a pillar without a summary by its mission', async () => {
    await store.insert('content_items', { slug: 'roads', type: 'pillar', status: 'published', title: 'Roads', details: { number: 12, mission: 'Build the roads that join us.' } })
    assert.equal((await describePage(store, '/work/pillars/roads')).description, 'Build the roads that join us.')
  })

  it('shortens hostile text without holding up the server', () => {
    const started = performance.now()
    for (const text of ['['.repeat(50_000), '!['.repeat(25_000), `${' '.repeat(49_999)}x`, '[a]('.repeat(12_500)]) excerpt(text)
    assert.ok(performance.now() - started < 500)
    assert.equal(excerpt('# Title\n\nSome **bold** words.'), 'Title Some bold words.')
    assert.match(excerpt('word '.repeat(5000)), /^(word )+word…$/)
  })

  it('escapes what the CMS holds, uses its favicon and survives a bad image address', () => {
    const meta = { status: 200, hidden: true, title: '"><script>', description: '$& <b>', image: 'https://', favicon: '/uploads/i.webp' }
    const html = renderPage(TEMPLATE, meta, 'https://site.example', '/x')
    assert.ok(!html.includes('<script>') && !html.includes('<b>') && !html.includes('old'))
    assert.ok(html.includes('og:image" content="https://site.example/images/derived/social-card.jpg"'))
    assert.ok(html.includes('<link rel="icon" href="/uploads/i.webp">') && !html.includes('favicon-32'))
    assert.ok(html.includes('noindex'))
  })
})
