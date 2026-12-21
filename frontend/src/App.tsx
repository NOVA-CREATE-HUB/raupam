import { lazy, Suspense } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { ErrorBoundary } from './components/ErrorBoundary'
import { useScroll } from './lib/useScroll'
import { SiteLayout } from './site/SiteLayout'
import { HomePage } from './site/HomePage'

const StoryPage = lazy(() => import('./site/StoryPage'))
const InitiativesPage = lazy(() => import('./site/InitiativesPage'))
const UpdatesPage = lazy(() => import('./site/UpdatesPage'))
const GalleryPage = lazy(() => import('./site/GalleryPage'))
const JoinPage = lazy(() => import('./site/JoinPage'))
const ItemPage = lazy(() => import('./site/ItemPage'))
const UnsubscribePage = lazy(() => import('./site/UnsubscribePage'))
const NotFoundPage = lazy(() => import('./site/NotFoundPage'))
const PreviewPage = lazy(() => import('./admin/PreviewPage'))
const AdminApp = lazy(() => import('./admin/AdminApp'))

/** Comes before the pages, so that a page with a place of its own to return to has the last word. */
function ScrollKeeper() {
  useScroll()
  return null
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
            <Route path="story" element={<StoryPage />} />
            <Route path="initiatives" element={<InitiativesPage />} />
            <Route path="initiatives/:slug" element={<ItemPage type="initiative" />} />
            <Route path="updates" element={<UpdatesPage />} />
            <Route path="updates/:slug" element={<ItemPage type="story" />} />
            <Route path="gallery" element={<GalleryPage />} />
            <Route path="gallery/:slug" element={<GalleryPage />} />
            <Route path="join" element={<JoinPage />} />
            <Route path="unsubscribe" element={<UnsubscribePage />} />
            <Route path=":slug" element={<ItemPage type="page" />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  )
}
