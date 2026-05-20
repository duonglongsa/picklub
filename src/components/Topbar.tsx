import { Icon } from './Icon'
import { useClub } from '../contexts/ClubContext'
import { ClubSelector } from './ClubSelector'

interface TopbarProps {
  dark: boolean
  onToggleTheme: () => void
}

export function Topbar({ dark, onToggleTheme }: TopbarProps) {
  const { activeClub } = useClub()

  return (
    <div className="topbar">
      <div className="brand-mark">P</div>
      <div style={{ flex: 1, fontWeight: 700, fontSize: 16 }}>
        {activeClub ? activeClub.club.name : 'Picklub'}
      </div>
      <ClubSelector />
      <button
        className="theme-toggle"
        onClick={onToggleTheme}
        title={dark ? 'Chế độ sáng' : 'Chế độ tối'}
      >
        <Icon name={dark ? 'sun' : 'moon'} size={16} />
      </button>
      <button className="theme-toggle" title="Thông báo">
        <Icon name="bell" size={16} />
      </button>
    </div>
  )
}
