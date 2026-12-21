import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import express, { Router, type Request } from 'express'
import { clientOrigins, isProduction } from './config/env.js'
import { createPageLimit } from './middleware/rateLimit.js'
import { readSettings } from './services/settings.js'
import { itemPath, KINDS, OWN_PAGE } from './shared/kinds.js'
import { listAll, type ContentItem, type Section, type Store } from './store/types.js'

const DIST = fileURLToPath(new URL('../../frontend/dist', import.meta.url))
const SOCIAL_CARD = '/images/derived/social-card.jpg'

/**
 * The site's own pages. Settings, Search and sharing names and describes each one; these names are
 * only used when it does not.
 */
const SECTIONS: Record<string, string> = {
  '/about': 'About',
  '/work': 'Our work',
  '/programmes': KINDS.initiative.many,
  '/publications': KINDS.story.many,
  '/library': KINDS.gallery.many,
  '/join': 'Join',
}

/** Addresses the site used before the mandate. They lead to the page that replaced them, item addresses included. */
export const MOVED: Record<string, string> = {
  '/story': '/about',
  '/initiatives': '/programmes',
  '/updates': '/publications',
  '/gallery': '/library',
}

/** Where an old address now lives, or null. */
export function movedTo(path: string): string | null {
  const [, first = '', ...rest] = path.split('/')
  const target = MOVED[`/${first}`]
  return target ? [target, ...rest].join('/') : null
}

/** Pages that work but should not turn up in a search engine. */
const isPrivate = (path: string) => /^\/(admin|preview|unsubscribe)(\/|$)/.test(path)

/** The public address of an item. Kinds without a page of their own point into the page that shows them. */
export const pathOf = ({ type, slug }: Pick<ContentItem, 'type' | 'slug'>) => itemPath(type, slug)

const escape = (value: string) => value.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

/** The start of a Markdown text as plain words, cut at the end of a word. */
export function excerpt(markdown: string): string {
  // Only the start is shown, and the patterns take far too long on a long run of brackets or spaces.
  const plain = markdown
    .slice(0, 2000)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s*(#+|>|[-*]|\d+\.)\s+/gm, '')
    .replace(/[*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return plain.length > 160 ? `${plain.slice(0, 157).replace(/\s\S*$/, '')}…` : plain
}

const bodyOf = (sections: Section[]) => sections.flatMap((s) => ('body' in s && s.body ? s.body : []))[0] ?? ''
const imageOf = (sections: Section[]) => sections.flatMap((s) => ('image_url' in s && s.image_url ? s.image_url : []))[0] ?? ''

export interface PageMeta {
  status: number
  /** Keeps the page out of search engines. */
  hidden: boolean
  title: string
  description: string
  image: string
  /** Blank means the icon that is built into the site. */
  favicon: string
}

/** Works out the title, description and sharing image for an address, using what the CMS holds. */
export async function describePage(store: Store, path: string): Promise<PageMeta> {
  const { seo, brand, words, story } = await readSettings(store)
  const base: PageMeta = {
    status: 200,
    hidden: isPrivate(path),
    title: seo.title,
    description: seo.description,
    image: seo.image_url || SOCIAL_CARD,
    favicon: brand.favicon_url,
  }
  if (path === '/unsubscribe') return { ...base, title: `Unsubscribe | ${brand.name}` }
  if (path === '/' || base.hidden) return base

  const section = SECTIONS[path]
  if (section) {
    const custom = seo.pages.find((page) => page.path === path)
    const fallback = path === '/join' ? words['join.title'] : section
    return {
      ...base,
      title: custom?.title || `${fallback} | ${brand.name}`,
      description: custom?.description || (path === '/about' ? story.heading : '') || base.description,
    }
  }

  const slug = path.split('/').pop() ?? ''
  const { rows } = await store.list('content_items', { where: { slug, status: 'published' }, limit: 1 })
  const item = rows[0]
  if (!item || pathOf(item) !== path) return { ...base, status: 404, hidden: true, title: `Page not found | ${brand.name}` }
  return {
    ...base,
    title: item.seo_title || `${item.title} | ${brand.name}`,
    description: item.seo_description || item.summary || excerpt(item.body || bodyOf(item.sections)) || base.description,
    image: item.image_url || imageOf(item.sections) || base.image,
  }
}

export function renderPage(template: string, meta: PageMeta, origin: string, path: string): string {
  const absolute = (address: string) => URL.parse(address, origin)?.href
  const url = escape(origin + path)
  const title = escape(meta.title)
  const description = escape(meta.description)
  const image = escape(absolute(meta.image) ?? absolute(SOCIAL_CARD) ?? SOCIAL_CARD)
  const head = [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}">`,
    `<link rel="canonical" href="${url}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:image" content="${image}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    ...(meta.hidden ? [`<meta name="robots" content="noindex">`] : []),
  ].join('\n    ')
  const html = template.replace(/<!--meta-->[\s\S]*<!--\/meta-->/, () => head)
  if (!meta.favicon) return html
  const icon = escape(meta.favicon)
  return html
    .replace(/<link rel="icon"[^>]*>/, () => `<link rel="icon" href="${icon}">`)
    .replace(/<link rel="apple-touch-icon"[^>]*>/, () => `<link rel="apple-touch-icon" href="${icon}">`)
}

/** Serves the built frontend, so one server can host the whole project. */
export function createSite(store: Store): Router {
  const router = Router()
  // The Host header is whatever the visitor sent, so search engines are only given the real address.
  const originOf = (req: Request) => (isProduction ? clientOrigins[0]! : `${req.protocol}://${req.get('host')}`)
  const limit = createPageLimit()

  router.get('/robots.txt', (req, res) => {
    res.type('text').send(`User-agent: *\nDisallow: /admin\nDisallow: /preview\nDisallow: /unsubscribe\nSitemap: ${originOf(req)}/sitemap.xml\n`)
  })

  router.get('/sitemap.xml', limit, async (req, res) => {
    const items = await listAll(store, 'content_items', {
      where: { status: 'published', type: [...OWN_PAGE] },
      order: [{ column: 'id', ascending: true }],
    })
    const entries = [
      ...['/', ...Object.keys(SECTIONS)].map((path) => ({ path, changed: '' })),
      ...items.map((item) => ({ path: pathOf(item), changed: `<lastmod>${new Date(item.updated_at).toISOString()}</lastmod>` })),
    ]
    const urls = entries.map(({ path, changed }) => `<url><loc>${escape(originOf(req) + path)}</loc>${changed}</url>`).join('')
    res.type('xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`)
  })

  // Old addresses keep working, and search engines learn the new ones.
  router.get(['/story', '/initiatives', '/updates', '/gallery', '/initiatives/*slug', '/updates/*slug', '/gallery/*slug'], (req, res) => {
    const path = req.path.replace(/(.)\/$/, '$1')
    // The gallery is now one tab of the Library.
    const query = req.originalUrl.slice(req.path.length) || (path === '/gallery' ? '?tab=mural' : '')
    res.redirect(301, movedTo(path)! + query)
  })

  if (!existsSync(join(DIST, 'index.html'))) return router
  const template = readFileSync(join(DIST, 'index.html'), 'utf8')

  router.use('/assets', express.static(join(DIST, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }))
  router.use(express.static(DIST, { index: false, maxAge: '1d' }))
  router.get('/{*path}', limit, async (req, res) => {
    const path = req.path.replace(/(.)\/$/, '$1')
    const meta = await describePage(store, path)
    res
      .status(meta.status)
      .set('Cache-Control', 'no-cache')
      .type('html')
      .send(renderPage(template, meta, originOf(req), path))
  })
  return router
}
