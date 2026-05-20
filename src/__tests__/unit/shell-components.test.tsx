import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { Sidebar } from '../../components/Sidebar'
import { Topbar } from '../../components/Topbar'
import { BottomNav } from '../../components/BottomNav'

// Mock useAuth
const mockSignOut = vi.fn()
const mockProfile: {
  id: string
  full_name: string
  email: string
  role: 'MEMBER' | 'ADMIN'
  elo_rating: number
  created_at: string
  updated_at: string
} = {
  id: 'user-1',
  full_name: 'Nguyễn Văn A',
  email: 'a@test.com',
  role: 'MEMBER',
  elo_rating: 1350,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
}

vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: mockProfile,
    signOut: mockSignOut,
    user: null,
    session: null,
    loading: false,
    signIn: vi.fn(),
    signUp: vi.fn(),
  }),
}))

// Mock useClub
vi.mock('../../contexts/ClubContext', () => ({
  useClub: () => ({
    clubs: [{
      club: { id: 'club-1', name: 'KTUD Pickleball', created_at: '2024-01-01T00:00:00Z', created_by: 'user-1' },
      membership: { id: 'mem-1', club_id: 'club-1', user_id: 'user-1', role: 'ADMIN', status: 'ACTIVE', elo_rating: 1350, joined_at: '2024-01-01T00:00:00Z' },
    }],
    activeClub: {
      club: { id: 'club-1', name: 'KTUD Pickleball', created_at: '2024-01-01T00:00:00Z', created_by: 'user-1' },
      membership: { id: 'mem-1', club_id: 'club-1', user_id: 'user-1', role: 'ADMIN', status: 'ACTIVE', elo_rating: 1350, joined_at: '2024-01-01T00:00:00Z' },
    },
    loading: false,
    setActiveClub: vi.fn(),
    refreshClubs: vi.fn(),
    isAdmin: true,
  }),
}))

// Mock ClubSelector component to avoid nested context issues
vi.mock('../../components/ClubSelector', () => ({
  ClubSelector: () => <div data-testid="club-selector">ClubSelector</div>,
}))

// Mock useNavigate
const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

function renderWithRouter(ui: React.ReactElement, initialRoute = '/') {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      {ui}
    </MemoryRouter>
  )
}

describe('Sidebar', () => {
  beforeEach(() => {
    mockProfile.role = 'MEMBER'
    mockNavigate.mockClear()
    mockSignOut.mockClear()
  })

  it('renders brand mark and text', () => {
    renderWithRouter(<Sidebar />)
    expect(screen.getByText('P')).toBeInTheDocument()
    expect(screen.getByText('Picklub')).toBeInTheDocument()
    expect(screen.getByText('CLB nội bộ')).toBeInTheDocument()
  })

  it('renders all member navigation items', () => {
    renderWithRouter(<Sidebar />)
    expect(screen.getByText('Trang chủ')).toBeInTheDocument()
    expect(screen.getByText('Bảng xếp hạng')).toBeInTheDocument()
    expect(screen.getByText('Ghi nhận kết quả')).toBeInTheDocument()
    expect(screen.getByText('Lịch sử đấu')).toBeInTheDocument()
    expect(screen.getByText('Trang cá nhân')).toBeInTheDocument()
  })

  it('renders member section label', () => {
    renderWithRouter(<Sidebar />)
    expect(screen.getByText('Thành viên')).toBeInTheDocument()
  })

  it('does not render admin nav items for MEMBER role', () => {
    mockProfile.role = 'MEMBER'
    renderWithRouter(<Sidebar />)
    expect(screen.queryByText('Quản trị')).toBeNull()
    expect(screen.queryByText('Duyệt trận đấu')).toBeNull()
    expect(screen.queryByText('Quản lý Thu-Chi')).toBeNull()
    expect(screen.queryByText('Báo cáo')).toBeNull()
  })

  it('renders admin nav items for ADMIN role', () => {
    mockProfile.role = 'ADMIN'
    renderWithRouter(<Sidebar />)
    expect(screen.getByText('Quản trị')).toBeInTheDocument()
    expect(screen.getByText('Duyệt trận đấu')).toBeInTheDocument()
    expect(screen.getByText('Quản lý Thu-Chi')).toBeInTheDocument()
    expect(screen.getByText('Báo cáo')).toBeInTheDocument()
  })

  it('renders admin section only for ADMIN role', () => {
    mockProfile.role = 'ADMIN'
    renderWithRouter(<Sidebar />)
    expect(screen.getByText('Quản trị')).toBeInTheDocument()
    expect(screen.getByText('Duyệt trận đấu')).toBeInTheDocument()
  })

  it('renders user card with name and tier', () => {
    renderWithRouter(<Sidebar />)
    expect(screen.getByText('Nguyễn Văn A')).toBeInTheDocument()
    // Avatar shows last word's first letter
    expect(screen.getByText('A')).toBeInTheDocument()
    // Silver tier for 1350
    expect(screen.getByText(/Silver/)).toBeInTheDocument()
  })

  it('highlights active nav item based on current route', () => {
    const { container } = renderWithRouter(<Sidebar />, '/leaderboard')
    const navItems = container.querySelectorAll('.nav-item')
    // Find the leaderboard item
    const leaderboardItem = Array.from(navItems).find((el) =>
      el.textContent?.includes('Bảng xếp hạng')
    )
    expect(leaderboardItem?.classList.contains('active')).toBe(true)
  })

  it('navigates when nav item is clicked', () => {
    renderWithRouter(<Sidebar />)
    fireEvent.click(screen.getByText('Bảng xếp hạng'))
    expect(mockNavigate).toHaveBeenCalledWith('/leaderboard')
  })

  it('calls signOut when sign out button is clicked', () => {
    renderWithRouter(<Sidebar />)
    fireEvent.click(screen.getByText('Đăng xuất'))
    expect(mockSignOut).toHaveBeenCalled()
  })

  it('navigates to profile when user card is clicked', () => {
    renderWithRouter(<Sidebar />)
    // Click the user card button
    const userCard = screen.getByText('Nguyễn Văn A').closest('button')
    fireEvent.click(userCard!)
    expect(mockNavigate).toHaveBeenCalledWith('/profile')
  })
})

describe('Topbar', () => {
  it('renders brand mark', () => {
    renderWithRouter(<Topbar dark={false} onToggleTheme={() => {}} />)
    expect(screen.getByText('P')).toBeInTheDocument()
    expect(screen.getByText('Picklub')).toBeInTheDocument()
  })

  it('renders moon icon in light mode', () => {
    const { container } = renderWithRouter(
      <Topbar dark={false} onToggleTheme={() => {}} />
    )
    const themeBtn = container.querySelector('.theme-toggle')
    expect(themeBtn).not.toBeNull()
  })

  it('renders notification bell', () => {
    const { container } = renderWithRouter(
      <Topbar dark={false} onToggleTheme={() => {}} />
    )
    const buttons = container.querySelectorAll('.theme-toggle')
    expect(buttons.length).toBe(2) // theme toggle + notification bell
  })

  it('calls onToggleTheme when theme button is clicked', () => {
    const onToggle = vi.fn()
    renderWithRouter(<Topbar dark={false} onToggleTheme={onToggle} />)
    const themeBtn = screen.getByTitle('Chế độ tối')
    fireEvent.click(themeBtn)
    expect(onToggle).toHaveBeenCalled()
  })

  it('shows sun icon title in dark mode', () => {
    renderWithRouter(<Topbar dark={true} onToggleTheme={() => {}} />)
    expect(screen.getByTitle('Chế độ sáng')).toBeInTheDocument()
  })
})

describe('BottomNav', () => {
  beforeEach(() => {
    mockNavigate.mockClear()
  })

  it('renders 5 navigation items', () => {
    const { container } = renderWithRouter(<BottomNav />)
    const items = container.querySelectorAll('.bottom-nav-item')
    expect(items.length).toBe(5)
  })

  it('renders correct labels', () => {
    renderWithRouter(<BottomNav />)
    expect(screen.getByText('Home')).toBeInTheDocument()
    expect(screen.getByText('BXH')).toBeInTheDocument()
    expect(screen.getByText('Ghi')).toBeInTheDocument()
    expect(screen.getByText('Lịch sử')).toBeInTheDocument()
    expect(screen.getByText('Cá nhân')).toBeInTheDocument()
  })

  it('highlights active item based on current route', () => {
    const { container } = renderWithRouter(<BottomNav />, '/leaderboard')
    const items = container.querySelectorAll('.bottom-nav-item')
    const bxhItem = Array.from(items).find((el) =>
      el.textContent?.includes('BXH')
    )
    expect(bxhItem?.classList.contains('active')).toBe(true)
  })

  it('highlights home item on root route', () => {
    const { container } = renderWithRouter(<BottomNav />, '/')
    const items = container.querySelectorAll('.bottom-nav-item')
    const homeItem = Array.from(items).find((el) =>
      el.textContent?.includes('Home')
    )
    expect(homeItem?.classList.contains('active')).toBe(true)
  })

  it('navigates when item is clicked', () => {
    renderWithRouter(<BottomNav />)
    fireEvent.click(screen.getByText('BXH'))
    expect(mockNavigate).toHaveBeenCalledWith('/leaderboard')
  })
})
