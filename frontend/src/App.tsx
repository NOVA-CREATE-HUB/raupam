import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { ErrorBoundary } from './components/ErrorBoundary'
import { useScroll } from './lib/useScroll'
import { SiteLayout } from './site/SiteLayout'
import { HomePage } from './site/HomePage'

const AboutPage = lazy(() => import('./site/AboutPage'))
const WorkPage = lazy(() => import('./site/work/WorkPage'))
const PillarPage = lazy(() => import('./site/work/PillarPage'))
const ProgrammesPage = lazy(() => import('./site/programmes/ProgrammesPage'))
const ProgrammePage = lazy(() => import('./site/programmes/ProgrammePage'))
const PublicationsPage = lazy(() => import('./site/publications/PublicationsPage'))
const PublicationPage = lazy(() => import('./site/publications/PublicationPage'))
const LibraryPage = lazy(() => import('./site/library/LibraryPage'))
const LibraryItemPage = lazy(() => import('./site/library/LibraryItemPage'))
const JoinPage = lazy(() => import('./site/JoinPage'))
const PageView = lazy(() => import('./site/PageView'))
const UnsubscribePage = lazy(() => import('./site/UnsubscribePage'))
const NotFoundPage = lazy(() => import('./site/NotFoundPage'))
const PreviewPage = lazy(() => import('./admin/PreviewPage'))
const AdminApp = lazy(() => import('./admin/AdminApp'))

/** Comes before the pages, so that a page with a place of its own to return to has the last word. */
function ScrollKeeper() {
  useScroll()
  return null
}

/** An older address. Its item, filters and anchor come along to the new one; `tab` is used when it brought no filters. */
function Moved({ to, tab }: { to: string; tab?: string }) {
  const { slug } = useParams()
  const { search, hash } = useLocation()
  const pathname = slug ? `${to}/${encodeURIComponent(slug)}` : to
  return <Navigate replace to={{ pathname, search: search || (tab && !slug ? `?tab=${tab}` : ''), hash }} />
}

export function App() {
  const { pathname } = useLocation()
  return (
    <>
      <ScrollKeeper />
      <Suspense fallback={<div className="min-h-dvh" aria-busy="true" />}>
        <Routes>
          <Route path="/admin/*" element={<AdminApp />} />
          <Route path="/preview/:id/*" element={<PreviewPage />} />
          <Route element={<ErrorBoundary at={pathname}><SiteLayout /></ErrorBoundary>}>
            <Route index element={<HomePage />} />
            <Route path="about" element={<AboutPage />} />
            <Route path="work" element={<WorkPage />} />
            <Route path="work/pillars/:slug" element={<PillarPage />} />
            <Route path="programmes" element={<ProgrammesPage />} />
            <Route path="programmes/:slug" element={<ProgrammePage />} />
            <Route path="publications" element={<PublicationsPage />} />
            <Route path="publications/:slug" element={<PublicationPage />} />
            <Route path="library" element={<LibraryPage />} />
            <Route path="library/:slug" element={<LibraryItemPage />} />
            <Route path="join" element={<JoinPage />} />
            <Route path="unsubscribe" element={<UnsubscribePage />} />

            <Route path="story" element={<Moved to="/about" />} />
            <Route path="initiatives" element={<Moved to="/programmes" />} />
            <Route path="initiatives/:slug" element={<Moved to="/programmes" />} />
            <Route path="updates" element={<Moved to="/publications" />} />
            <Route path="updates/:slug" element={<Moved to="/publications" />} />
            <Route path="gallery" element={<Moved to="/library" tab="mural" />} />
            <Route path="gallery/:slug" element={<Moved to="/library" />} />

            <Route path=":slug" element={<PageView />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  )
}
