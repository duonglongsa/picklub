import { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Outlet } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import { Sidebar } from './components/Sidebar'
import { Topbar } from './components/Topbar'
import { BottomNav } from './components/BottomNav'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import LeaderboardPage from './pages/LeaderboardPage'
import RecordMatchPage from './pages/RecordMatchPage'
import HistoryPage from './pages/HistoryPage'
import ProfilePage from './pages/ProfilePage'
import FinancePage from './pages/FinancePage'
import ReportPage from './pages/ReportPage'
import MatchApprovalPage from './pages/MatchApprovalPage'
import ClubDiscoveryPage from './pages/ClubDiscoveryPage'
import CreateClubPage from './pages/CreateClubPage'
import MemberManagementPage from './pages/MemberManagementPage'

function Layout() {
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem('theme')
    if (saved) return saved === 'dark'
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light')
    localStorage.setItem('theme', dark ? 'dark' : 'light')
  }, [dark])

  const toggleTheme = () => setDark((prev) => !prev)

  return (
    <div className="app">
      <Sidebar dark={dark} onToggleTheme={toggleTheme} />
      <Topbar dark={dark} onToggleTheme={toggleTheme} />
      <main className="main">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Login — no layout */}
          <Route path="/login" element={<LoginPage />} />

          {/* Protected routes — require authentication */}
          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              {/* Member routes */}
              <Route path="/" element={<DashboardPage />} />
              <Route path="/leaderboard" element={<LeaderboardPage />} />
              <Route path="/record" element={<RecordMatchPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/profile" element={<ProfilePage />} />

              {/* Finance routes — viewable by all members, edit restricted in-page */}
              <Route path="/finance" element={<FinancePage />} />
              <Route path="/report" element={<ReportPage />} />

              {/* Admin routes */}
              <Route path="/match-approval" element={<MatchApprovalPage />} />
              <Route path="/members" element={<MemberManagementPage />} />

              {/* Club routes */}
              <Route path="/clubs" element={<ClubDiscoveryPage />} />
              <Route path="/clubs/create" element={<CreateClubPage />} />

            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
