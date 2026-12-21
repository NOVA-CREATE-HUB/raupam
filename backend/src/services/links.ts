import { itemPath, OWN_PAGE } from '../shared/kinds.js'
import type { ContentItem, Profile, Store } from '../store/types.js'
import { readAdminSettings, settingSchemas, writeSetting, type Settings } from './settings.js'

/** Addresses the public site already uses, so a CMS page cannot take them. */
export const RESERVED = new Set([
  'story', 'initiatives', 'updates', 'gallery', 'join', 'unsubscribe', 'admin', 'preview',
  'about', 'work', 'programmes', 'publications', 'library',
  'api', 'uploads', 'images', 'assets', 'fonts', 'robots', 'sitemap',
])

/** The address without what follows it: "/work?tab=economy#food" is "/work". */
const pathIn = (href: string) => href.split(/[?#]/)[0]!.replace(/(.)\/$/, '$1')

/** The end of an address that only an item of the CMS can answer, or nothing for the site's own sections, files and other sites. */
function slugIn(path: string): string | undefined {
  const page = path.match(/^\/([^/.]+)$/)?.[1]
  if (page) return RESERVED.has(page.toLowerCase()) ? undefined : page
  return OWN_PAGE.map((type) => itemPath(type, '')).filter((start) => start !== '/').flatMap((start) => (path.startsWith(start) ? path.slice(start.length) : []))[0]
}

/**
 * The settings as visitors get them: a link to something that is not public now is left out, or its
 * label is blank, which hides it. What is saved stays as it is, so the link returns with its page.
 */
export async function hideDeadLinks(store: Store, settings: Settings): Promise<Settings> {
  const { navigation, hero, words } = settings
  const paths = [...navigation.items.map(({ href }) => href), navigation.cta_href, hero.primary_href, hero.secondary_href, words['footer.constitution_path'], words['footer.privacy_path']].map(pathIn)
  const wanted = new Map(paths.flatMap((path) => (slugIn(path) ? [[path, slugIn(path)!] as const] : [])))
  if (!wanted.size) return settings
  const { rows } = await store.list('content_items', { where: { slug: [...new Set(wanted.values())], status: 'published' } })
  for (const { type, slug } of rows) wanted.delete(itemPath(type, slug))
  if (!wanted.size) return settings

  const label = (text: string, href: string) => (wanted.has(pathIn(href)) ? '' : text)
  const constitution = words['footer.constitution_path']
  const privacy = words['footer.privacy_path']
  return {
    ...settings,
    navigation: { ...navigation, items: navigation.items.filter(({ href }) => !wanted.has(pathIn(href))), cta_label: label(navigation.cta_label, navigation.cta_href) },
    hero: { ...hero, primary_label: label(hero.primary_label, hero.primary_href), secondary_label: label(hero.secondary_label, hero.secondary_href) },
    words: {
      ...words,
      'about.constitution_link': label(words['about.constitution_link'], constitution),
      'footer.constitution_link': label(words['footer.constitution_link'], constitution),
      'footer.privacy_link': label(words['footer.privacy_link'], privacy),
      'join.privacy_link': label(words['join.privacy_link'], privacy),
    },
  }
}

/** Takes the links of the menu, the home opening and the footer along when an item moves to another address. */
export async function followMove(store: Store, before: ContentItem, after: ContentItem, actor: Profile) {
  const from = itemPath(before.type, before.slug)
  const to = itemPath(after.type, after.slug)
  if (from === to || !OWN_PAGE.includes(before.type) || !OWN_PAGE.includes(after.type)) return
  const { navigation, hero, words } = await readAdminSettings(store)
  const move = (text: string) => (pathIn(text) === from ? to + text.slice(from.length).replace(/^\//, '') : text)
  const moved = {
    navigation: { ...navigation, items: navigation.items.map((item) => ({ ...item, href: move(item.href) })), cta_href: move(navigation.cta_href) },
    hero: { ...hero, primary_href: move(hero.primary_href), secondary_href: move(hero.secondary_href) },
    words: { ...words, 'footer.constitution_path': move(words['footer.constitution_path']), 'footer.privacy_path': move(words['footer.privacy_path']) },
  }
  const saved = { navigation, hero, words }
  for (const key of ['navigation', 'hero', 'words'] as const) {
    if (JSON.stringify(moved[key]) !== JSON.stringify(saved[key])) await writeSetting(store, key, settingSchemas[key].parse(moved[key]), actor)
  }
}
