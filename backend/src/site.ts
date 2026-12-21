import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import express, { Router, type Request } from 'express'
import { readSettings } from './services/settings.js'
import { listAll, type ContentItem, type Section, type Store } from './store/types.js'

const DIST = fileURLToPath(new URL('../../frontend/dist', import.meta.url))
const SOCIAL_CARD = '/images/derived/social-card.jpg'

const SECTIONS: Record<string, string> = {
  '/story': 'Story',
  '/initiatives': 'Initiatives',
  '/updates': 'Updates',
  '/gallery': 'Gallery',
  '/join': 'Join and contact',
}

/** Pages that work but should not turn up in a search engine. */
const isPrivate = (path: string) => /^\/(admin|preview|unsubscribe)(\/|$)/.test(path)

const FOLDERS: Record<string, ContentItem['type']> = { initiatives: 'initiative', updates: 'story', gallery: 'gallery' }

export const pathOf = ({ type, slug }: Pick<ContentItem, 'type' | 'slug'>) => {
  const folder = Object.keys(FOLDERS).find((key) => FOLDERS[key] === type)
  return folder ? `/${folder}/${slug}` : `/${slug}`
}

const escape = (value: string) => value.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

/** The start of a Markdown text as plain words, cut at the end of a word. */
function excerpt(markdown: string): string {
  const plain = markdown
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
  const { seo, brand } = await readSettings(store)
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
    return {
      ...base,
      title: custom?.title || `${section} | ${brand.name}`,
      description: custom?.description || base.description,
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
  const originOf = (req: Request) => `${req.protocol}://${req.get('host')}`

  router.get('/robots.txt', (req, res) => {
    res.type('text').send(`User-agent: *\nDisallow: /admin\nDisallow: /preview\nDisallow: /unsubscribe\nSitemap: ${originOf(req)}/sitemap.xml\n`)
  })

  router.get('/sitemap.xml', async (req, res) => {
    const items = await listAll(store, 'content_items', { where: { status: 'published' }, order: [{ column: 'id', ascending: true }] })
    const entries = [
      ...['/', ...Object.keys(SECTIONS)].map((path) => ({ path, changed: '' })),
      ...items.map((item) => ({ path: pathOf(item), changed: `<lastmod>${new Date(item.updated_at).toISOString()}</lastmod>` })),
    ]
    const urls = entries.map(({ path, changed }) => `<url><loc>${escape(originOf(req) + path)}</loc>${changed}</url>`).join('')
    res.type('xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`)
  })

  if (!existsSync(join(DIST, 'index.html'))) return router
  const template = readFileSync(join(DIST, 'index.html'), 'utf8')

  router.use('/assets', express.static(join(DIST, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }))
  router.use(express.static(DIST, { index: false, maxAge: '1d' }))
  router.get('/{*path}', async (req, res) => {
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
