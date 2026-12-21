import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import express, { Router, type Request } from 'express'
import { readSettings } from './services/settings.js'
import type { ContentItem, Store } from './store/types.js'

const DIST = fileURLToPath(new URL('../../frontend/dist', import.meta.url))
const SOCIAL_CARD = '/images/derived/social-card.jpg'

const SECTIONS: Record<string, string> = {
  '/story': 'Story',
  '/initiatives': 'Initiatives',
  '/updates': 'Updates',
  '/gallery': 'Gallery',
  '/join': 'Join and contact',
}

const FOLDERS: Record<string, ContentItem['type']> = { initiatives: 'initiative', updates: 'story', gallery: 'gallery' }

export const pathOf = ({ type, slug }: ContentItem) => {
  const folder = Object.keys(FOLDERS).find((key) => FOLDERS[key] === type)
  return folder ? `/${folder}/${slug}` : `/${slug}`
}

const escape = (value: string) => value.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

export interface PageMeta {
  status: number
  title: string
  description: string
  image: string
}

/** Works out the title, description and sharing image for an address, using what the CMS holds. */
export async function describePage(store: Store, path: string): Promise<PageMeta> {
  const { seo, brand } = await readSettings(store)
  const base = { status: 200, title: seo.title, description: seo.description, image: seo.image_url || SOCIAL_CARD }
  if (path === '/' || path.startsWith('/admin') || path.startsWith('/preview')) return base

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
  const { rows } = await store.list('content_items', { where: { slug, is_published: true }, limit: 1 })
  const item = rows[0]
  if (!item || pathOf(item) !== path) return { ...base, status: 404, title: `Page not found | ${brand.name}` }
  return {
    ...base,
    title: item.seo_title || `${item.title} | ${brand.name}`,
    description: item.seo_description || item.summary || base.description,
    image: item.image_url || base.image,
  }
}

export function renderPage(template: string, meta: PageMeta, origin: string, path: string): string {
  const url = escape(origin + path)
  const title = escape(meta.title)
  const description = escape(meta.description)
  const image = escape(new URL(meta.image, origin).href)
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
  ].join('\n    ')
  return template.replace(/<!--meta-->[\s\S]*<!--\/meta-->/, () => head)
}

/** Serves the built frontend, so one server can host the whole project. */
export function createSite(store: Store): Router {
  const router = Router()
  const originOf = (req: Request) => `${req.protocol}://${req.get('host')}`

  router.get('/robots.txt', (req, res) => {
    res.type('text').send(`User-agent: *\nDisallow: /admin\nDisallow: /preview\nSitemap: ${originOf(req)}/sitemap.xml\n`)
  })

  router.get('/sitemap.xml', async (req, res) => {
    const { rows } = await store.list('content_items', { where: { is_published: true }, limit: 1000 })
    const paths = ['/', ...Object.keys(SECTIONS), ...rows.map(pathOf)]
    const urls = paths.map((path) => `<url><loc>${escape(originOf(req) + path)}</loc></url>`).join('')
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
