import { useLocation, useNavigate } from 'react-router-dom'
import { Icon } from './Icon'
import type { IconName } from './Icon'

interface BottomNavItem {
  id: string
  path: string
  label: string
  icon: IconName
}

const ITEMS: BottomNavItem[] = [
  { id: 'dashboard', path: '/', label: 'Home', icon: 'home' },
  { id: 'leaderboard', path: '/leaderboard', label: 'BXH', icon: 'trophy' },
  { id: 'record', path: '/record', label: 'Ghi', icon: 'plus-circle' },
  { id: 'history', path: '/history', label: 'Lịch sử', icon: 'history' },
  { id: 'profile', path: '/profile', label: 'Cá nhân', icon: 'user' },
]

export function BottomNav() {
  const location = useLocation()
  const navigate = useNavigate()

  const isActive = (path: string) => location.pathname === path

  return (
    <div className="bottom-nav">
      {ITEMS.map((item) => (
        <button
          key={item.id}
          className={`bottom-nav-item${isActive(item.path) ? ' active' : ''}`}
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
