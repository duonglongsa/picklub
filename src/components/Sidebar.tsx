import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { getTierForElo } from '../utils/tiers'
import { Icon } from './Icon'
import type { IconName } from './Icon'

interface NavItem {
  id: string
  path: string
  label: string
  icon: IconName
}

const NAV_MEMBER: NavItem[] = [
  { id: 'dashboard', path: '/', label: 'Trang chủ', icon: 'home' },
  { id: 'leaderboard', path: '/leaderboard', label: 'Bảng xếp hạng', icon: 'trophy' },
  { id: 'record', path: '/record', label: 'Ghi nhận kết quả', icon: 'plus-circle' },
  { id: 'history', path: '/history', label: 'Lịch sử đấu', icon: 'history' },
  { id: 'profile', path: '/profile', label: 'Trang cá nhân', icon: 'user' },
]

const NAV_ADMIN: NavItem[] = [
  { id: 'match-approval', path: '/match-approval', label: 'Duyệt trận đấu', icon: 'check' },
  { id: 'finance', path: '/finance', label: 'Quản lý Thu-Chi', icon: 'wallet' },
  { id: 'report', path: '/report', label: 'Báo cáo', icon: 'chart' },
]

interface SidebarProps {
  dark?: boolean
  onToggleTheme?: () => void
}

export function Sidebar({ dark = false, onToggleTheme }: SidebarProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const { profile, signOut } = useAuth()

  const isActive = (path: string) => location.pathname === path

  const tier = profile ? getTierForElo(profile.elo_rating) : null
  const avatarText = profile?.full_name
    ? profile.full_name.split(' ').slice(-1)[0][0]
    : '?'

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-mark">P</div>
        <div className="brand-text">
          <span className="brand-text-name">Picklub</span>
          <span className="brand-text-sub">CLB nội bộ</span>
        </div>
      </div>

      <div className="nav-section">Thành viên</div>
      {NAV_MEMBER.map((item) => (
        <button
          key={item.id}
          className={`nav-item${isActive(item.path) ? ' active' : ''}`}
          onClick={() => navigate(item.path)}
        >
          <span className="ic">
            <Icon name={item.icon} size={18} />
          </span>
          <span>{item.label}</span>
        </button>
      ))}

      {profile?.role === 'ADMIN' && (
        <>
          <div className="nav-section">Quản trị</div>
          {NAV_ADMIN.map((item) => (
            <button
              key={item.id}
              className={`nav-item${isActive(item.path) ? ' active' : ''}`}
              onClick={() => navigate(item.path)}
            >
              <span className="ic">
                <Icon name={item.icon} size={18} />
              </span>
              <span>{item.label}</span>
            </button>
          ))}
        </>
      )}

      <div className="nav-spacer" />

      <button
        className="nav-item"
        onClick={onToggleTheme}
        title={dark ? 'Chế độ sáng' : 'Chế độ tối'}
      >
        <span className="ic">
          <Icon name={dark ? 'sun' : 'moon'} size={18} />
        </span>
        <span>{dark ? 'Chế độ sáng' : 'Chế độ tối'}</span>
      </button>

      <button
        className="nav-item"
        onClick={() => signOut()}
      >
        <span className="ic">
          <Icon name="logout" size={18} />
        </span>
        <span>Đăng xuất</span>
      </button>

      <button
        className="user-card"
        onClick={() => navigate('/profile')}
        style={{ border: 0, cursor: 'default', textAlign: 'left' }}
      >
        <div className="avatar">{avatarText}</div>
        <div className="user-card-info">
          <div className="user-card-name">{profile?.full_name ?? ''}</div>
          <div className="user-card-tier">
            {tier && (
              <span
                className={`tier-badge ${tier.className}`}
                style={{ padding: '1px 6px 1px 4px', fontSize: 10 }}
              >
                <span className="dot" />
                {tier.label} · {profile?.elo_rating}
              </span>
            )}
          </div>
        </div>
      </button>
    </aside>
  )
}
