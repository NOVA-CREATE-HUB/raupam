import { Route, Routes } from 'react-router-dom'
import ContentEditorPage from './content/ContentEditorPage'
import ContentListPage from './content/ContentListPage'
import TermsPage from './content/TermsPage'
import MediaPage from './library/MediaPage'
import MessagesPage from './people/MessagesPage'
import NotificationsPage from './people/NotificationsPage'
import SubscribersPage from './people/SubscribersPage'
import ProfilePage from './settings/ProfilePage'
import SettingsPage from './settings/SettingsPage'
import TeamPage from './settings/TeamPage'
import DashboardPage from './shell/DashboardPage'
import ForgotPage from './shell/ForgotPage'
import LoginPage from './shell/LoginPage'
import ResetPage from './shell/ResetPage'

export default function AdminApp() {
  return (
    <div className="cms min-h-dvh bg-bg text-ink">
      <Routes>
        <Route path="login" element={<LoginPage />} />
        <Route path="forgot" element={<ForgotPage />} />
        <Route path="reset" element={<ResetPage />} />
        <Route index element={<DashboardPage />} />
        <Route path="content" element={<ContentListPage />} />
        <Route path="content/new" element={<ContentEditorPage />} />
        <Route path="content/:id" element={<ContentEditorPage />} />
        <Route path="terms" element={<TermsPage />} />
        <Route path="media" element={<MediaPage />} />
        <Route path="messages" element={<MessagesPage />} />
        <Route path="subscribers" element={<SubscribersPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="team" element={<TeamPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Routes>
    </div>
  )
}
