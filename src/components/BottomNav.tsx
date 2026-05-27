import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { Icon } from './Icon'
import type { IconName } from './Icon'

interface BottomNavItem {
  id: string
  path: string
  label: string
  icon: IconName
}

const MEMBER_ITEMS: BottomNavItem[] = [
  { id: 'dashboard', path: '/', label: 'Home', icon: 'home' },
  { id: 'leaderboard', path: '/leaderboard', label: 'BXH', icon: 'trophy' },
  { id: 'record', path: '/record', label: 'Ghi', icon: 'plus-circle' },
  { id: 'finance', path: '/finance', label: 'Tài chính', icon: 'wallet' },
  { id: 'profile', path: '/profile', label: 'Cá nhân', icon: 'user' },
]

const ADMIN_ITEMS: BottomNavItem[] = [
  { id: 'dashboard', path: '/', label: 'Home', icon: 'home' },
  { id: 'leaderboard', path: '/leaderboard', label: 'BXH', icon: 'trophy' },
  { id: 'record', path: '/record', label: 'Ghi', icon: 'plus-circle' },
  { id: 'finance', path: '/finance', label: 'Tài chính', icon: 'wallet' },
  { id: 'admin', path: '/match-approval', label: 'Quản trị', icon: 'settings' },
  { id: 'profile', path: '/profile', label: 'Cá nhân', icon: 'user' },
]

// Admin paths — used to highlight the "Quản trị" tab
const ADMIN_PATHS = ['/match-approval', '/report', '/members']

export function BottomNav() {
  const location = useLocation()
  const navigate = useNavigate()
  const { profile } = useAuth()

  const isAdmin = profile?.role === 'ADMIN'
  const items = isAdmin ? ADMIN_ITEMS : MEMBER_ITEMS

  const isActive = (item: BottomNavItem) => {
    if (item.id === 'admin') {
      return ADMIN_PATHS.includes(location.pathname)
    }
    return location.pathname === item.path
  }

  return (
    <div
      className="bottom-nav"
      style={isAdmin ? { gridTemplateColumns: 'repeat(6, 1fr)' } : undefined}
    >
      {items.map((item) => (
        <button
          key={item.id}
          className={`bottom-nav-item${isActive(item) ? ' active' : ''}`}
          onClick={() => navigate(item.path)}
        >
          <span className="ic">
            <Icon name={item.icon} size={20} />
          </span>
          <span>{item.label}</span>
        </button>
      ))}
    </div>
  )
}
