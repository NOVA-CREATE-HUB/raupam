import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { AdminLoading } from './shell/AdminLoading'
import DashboardPage from './shell/DashboardPage'
import ForgotPage from './shell/ForgotPage'
import LoginPage from './shell/LoginPage'
import { AdminNotFound, Restricted } from './shell/notices'
import ResetPage from './shell/ResetPage'
import { StaffGate } from './shell/StaffGate'

const ContentEditorPage = lazy(() => import('./content/ContentEditorPage'))
const ContentListPage = lazy(() => import('./content/ContentListPage'))
const TermsPage = lazy(() => import('./content/TermsPage'))
const MediaPage = lazy(() => import('./library/MediaPage'))
const MessagesPage = lazy(() => import('./people/MessagesPage'))
const NotificationsPage = lazy(() => import('./people/NotificationsPage'))
const SubscribersPage = lazy(() => import('./people/SubscribersPage'))
const ProfilePage = lazy(() => import('./settings/ProfilePage'))
const SettingsPage = lazy(() => import('./settings/SettingsPage'))
const TeamPage = lazy(() => import('./settings/TeamPage'))

export default function AdminApp() {
  return (
    <div className="cms min-h-dvh bg-bg text-ink">
      <Suspense fallback={<AdminLoading />}>
        <Routes>
          <Route path="login" element={<LoginPage />} />
          <Route path="forgot" element={<ForgotPage />} />
          <Route path="reset" element={<ResetPage />} />
          <Route element={<StaffGate />}>
            <Route index element={<DashboardPage />} />
            <Route path="content" element={<ContentListPage />} />
            <Route path="content/new" element={<ContentEditorPage />} />
            <Route path="content/:id" element={<ContentEditorPage />} />
            <Route path="media" element={<MediaPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route element={<Restricted to="admin" />}>
              <Route path="terms" element={<TermsPage />} />
              <Route path="messages" element={<MessagesPage />} />
              <Route path="subscribers" element={<SubscribersPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
            <Route element={<Restricted to="super_admin" />}>
              <Route path="team" element={<TeamPage />} />
            </Route>
            <Route path="*" element={<AdminNotFound />} />
          </Route>
        </Routes>
      </Suspense>
    </div>
  )
}
