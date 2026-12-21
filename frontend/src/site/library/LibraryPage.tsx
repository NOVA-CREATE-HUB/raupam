import { useEffect } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { LIBRARY_COLLECTIONS, type LibraryCollection } from '../../../../backend/src/shared/kinds'
import { useWords } from '../../lib/settings'
import type { ContentItem } from '../../lib/types'
import { useApi } from '../../lib/useApi'
import { usePageMeta } from '../../lib/usePageMeta'
import NotFoundPage from '../NotFoundPage'
import { LoadError, SectionHead } from '../SectionParts'
import { detailsOf, useKind } from '../work/data'
import { categoryFilter, Filters, inCategory } from '../work/Filters'
import { Tabs, TabPanel, type Tab } from '../work/Tabs'
import { CanonPanel } from './LibraryCanon'
import { Viewer } from './LibraryViewer'
import { WallPanel } from './LibraryWall'

const TABS = ['canon', ...(Object.keys(LIBRARY_COLLECTIONS) as LibraryCollection[])] as const
type LibraryTab = (typeof TABS)[number]
const isTab = (value: string | null): value is LibraryTab => TABS.includes(value as LibraryTab)

/** Gallery items saved before the Library had collections all belong to the mural. */
export const collectionOf = (item: ContentItem): LibraryCollection => {
  const collection = detailsOf(item, 'gallery').collection
  return collection && collection in LIBRARY_COLLECTIONS ? collection : 'mural'
}

/** The Library, and with a slug in the address, one of its works open over it. `at` holds one tab open, for the CMS preview. */
export default function LibraryPage({ at }: { at?: LibraryTab }) {
  const { slug } = useParams()
  const words = useWords()
  const navigate = useNavigate()
  const { state } = useLocation()
  const [params] = useSearchParams()
  const canon = useKind('canon')
  const gallery = useKind('gallery')

  const listed = gallery.items.find((item) => item.slug === slug)
  // The list has a limit, and may not have come at all, so a work that is not in it is asked for by name.
  const older = useApi<ContentItem>(slug && !listed && !gallery.loading ? `/content/${encodeURIComponent(slug)}` : null)
  const open = listed ?? (older.data?.type === 'gallery' ? older.data : undefined)

  const asked = params.get('tab')
  // Canon entries link to /library#slug, which lands here on the first tab.
  const current: LibraryTab = open ? collectionOf(open) : at ? at : isTab(asked) ? asked : 'canon'
  const inTab = (tab: LibraryTab) => gallery.items.filter((item) => collectionOf(item) === tab)
  const all = current === 'canon' ? [] : inTab(current)
  const category = categoryFilter(all, all, '/library', params, words('library.all_categories'))
  const wall = all.filter((item) => inCategory(item, category.chosen))
  // A shared link may point to a work the list does not hold; it still opens, on its own.
  const around = open && !wall.includes(open) ? [open] : wall

  usePageMeta(open?.title ?? words('library.title'), open ? open.seo_description || open.summary : words('library.description'), open?.seo_title)
  useReturn(slug)

  if (slug && !open && (older.error || older.data)) return older.error && older.error.status !== 404 ? <LoadError error={older.error} retry={older.reload} /> : <NotFoundPage />

  const close = () => (state?.fromWall ? navigate(-1) : navigate(`/library?tab=${current}`, { replace: true }))
  const count = (tab: LibraryTab) => (tab === 'canon' ? (canon.loading ? undefined : canon.items.length) : gallery.loading ? undefined : inTab(tab).length)
  const tabs: Tab<LibraryTab>[] = TABS.map((key) => ({ key, label: words(`library.tab_${key}` as const), href: `/library?tab=${key}`, count: count(key) }))

  return (
    <div className="pb-24 md:pb-36">
      <SectionHead title={words('library.title')}>{words('library.intro')}</SectionHead>
      <Tabs id="library" label={words('library.tabs_label')} tabs={tabs} current={current} />
      <TabPanel id="library" current={current}>
        <div className="pt-12 md:pt-20">
          {current === 'canon' ? (
            <CanonPanel list={canon} />
          ) : (
            <>
              {(category.choices.length > 2 || category.chosen) && (
                <div className="frame mb-12 md:mb-16">
                  <Filters label={words('library.category_filter')} choices={category.choices} chosen={category.chosen} />
                </div>
              )}
              <WallPanel key={current} collection={current} list={gallery} items={wall} intro={words(`library.${current}_intro` as const)} empty={words(`library.${current}_empty` as const)} />
            </>
          )}
        </div>
      </TabPanel>
      {open && <Viewer item={open} items={around} onClose={close} />}
    </div>
  )
}

/**
 * Where the wall was and which work was open. Kept outside the page, because /library and
 * /library/:slug are separate routes and the page is drawn afresh when a work opens or closes.
 * null means the visitor has just arrived from elsewhere.
 */
const memory = { position: 0, slug: null as string | undefined | null }

/**
 * Opening and closing a work changes the address, which scrolls the site to the top. This puts
 * the wall back where it was, and returns the keyboard to the work seen last.
 */
function useReturn(slug: string | undefined) {
  useEffect(() => {
    const remember = () => {
      memory.position = window.scrollY
    }
    window.addEventListener('scroll', remember, { passive: true })
    return () => {
      window.removeEventListener('scroll', remember)
      // Leaving the Library altogether: the next visit starts afresh.
      if (!/^\/library(\/|$)/.test(window.location.pathname)) memory.slug = null
    }
  }, [])
  useEffect(() => {
    const before = memory.slug
    memory.slug = slug
    if (before === null || before === slug) return
    window.scrollTo({ top: memory.position, behavior: 'instant' })
    if (!slug && before) document.getElementById(`work-${before}`)?.focus({ preventScroll: true })
  }, [slug])
}
