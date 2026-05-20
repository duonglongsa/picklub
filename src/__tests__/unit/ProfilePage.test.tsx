import { render, screen, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import ProfilePage from '../../pages/ProfilePage'

// Mock useAuth
const mockUser = { id: 'user-1' }
const mockProfile = {
  id: 'user-1',
  full_name: 'Nguyễn Văn Thắng',
  email: 'thang@test.com',
  role: 'MEMBER' as const,
  elo_rating: 1350,
  created_at: '2024-01-15T00:00:00Z',
  updated_at: '2024-04-01T00:00:00Z',
}

vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({
    user: mockUser,
    profile: mockProfile,
    session: null,
    loading: false,
    signIn: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn(),
  }),
}))

// Mock useClub
vi.mock('../../contexts/ClubContext', () => ({
  useClub: () => ({
    clubs: [{
      club: { id: 'club-1', name: 'KTUD Pickleball', created_at: '2024-01-01T00:00:00Z', created_by: 'user-1' },
      membership: { id: 'mem-1', club_id: 'club-1', user_id: 'user-1', role: 'MEMBER', status: 'ACTIVE', elo_rating: 1350, joined_at: '2024-01-01T00:00:00Z' },
    }],
    activeClub: {
      club: { id: 'club-1', name: 'KTUD Pickleball', created_at: '2024-01-01T00:00:00Z', created_by: 'user-1' },
      membership: { id: 'mem-1', club_id: 'club-1', user_id: 'user-1', role: 'MEMBER', status: 'ACTIVE', elo_rating: 1350, joined_at: '2024-01-01T00:00:00Z' },
    },
    loading: false,
    setActiveClub: vi.fn(),
    refreshClubs: vi.fn(),
    isAdmin: false,
  }),
}))

// Mock services
const mockGetUserProfile = vi.fn()
const mockGetLeaderboard = vi.fn()

vi.mock('../../services/leaderboard', () => ({
  getUserProfile: (...args: unknown[]) => mockGetUserProfile(...args),
  getLeaderboard: (...args: unknown[]) => mockGetLeaderboard(...args),
}))

// ============ Test data ============

const mockUserStats = {
  id: 'user-1',
  full_name: 'Nguyễn Văn Thắng',
  email: 'thang@test.com',
  role: 'MEMBER',
  elo_rating: 1350,
  created_at: '2024-01-15T00:00:00Z',
  updated_at: '2024-04-01T00:00:00Z',
  total_matches: 20,
  wins: 14,
  losses: 6,
  win_rate: 70,
  recent_matches: [
    {
      match_id: 'm1',
      played_at: '2024-04-01T10:00:00Z',
      mode: 'SINGLES',
      team: 'TEAM_A',
      is_winner: true,
      elo_before: 1340,
      elo_after: 1350,
      elo_change: 10,
    },
    {
      match_id: 'm2',
      played_at: '2024-03-28T10:00:00Z',
      mode: 'DOUBLES',
      team: 'TEAM_B',
      is_winner: true,
      elo_before: 1325,
      elo_after: 1340,
      elo_change: 15,
    },
    {
      match_id: 'm3',
      played_at: '2024-03-25T10:00:00Z',
      mode: 'SINGLES',
      team: 'TEAM_A',
      is_winner: false,
      elo_before: 1345,
      elo_after: 1325,
      elo_change: -20,
    },
  ],
}

const mockLeaderboardData = [
  {
    rank: 1,
    user_id: 'user-2',
    full_name: 'Trần Minh Đức',
    elo_rating: 1500,
    total_matches: 30,
    wins: 22,
    losses: 8,
    win_rate: 73.3,
    current_streak: 'W5',
  },
  {
    rank: 2,
    user_id: 'user-1',
    full_name: 'Nguyễn Văn Thắng',
    elo_rating: 1350,
    total_matches: 20,
    wins: 14,
    losses: 6,
    win_rate: 70,
    current_streak: 'W2',
  },
]

function renderProfile() {
  return render(
    <MemoryRouter>
      <ProfilePage />
    </MemoryRouter>
  )
}

describe('ProfilePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetUserProfile.mockResolvedValue(mockUserStats)
    mockGetLeaderboard.mockResolvedValue(mockLeaderboardData)
  })

  it('shows loading state initially', () => {
    mockGetUserProfile.mockReturnValue(new Promise(() => {}))
    mockGetLeaderboard.mockReturnValue(new Promise(() => {}))

    renderProfile()
    expect(screen.getByText('Đang tải dữ liệu...')).toBeInTheDocument()
  })

  it('shows error state when data fetch fails', async () => {
    mockGetUserProfile.mockRejectedValue(new Error('Network error'))
    renderProfile()
    await waitFor(() => {
      expect(screen.getByText('Không thể tải dữ liệu. Vui lòng thử lại.')).toBeInTheDocument()
    })
  })

  it('renders hero section with name, tier badge, rank, and join date', async () => {
    renderProfile()
    await waitFor(() => {
      expect(screen.getByText('Nguyễn Văn Thắng')).toBeInTheDocument()
      // Silver appears in both tier badge and progress bar
      expect(screen.getAllByText('Silver').length).toBeGreaterThanOrEqual(1)
      expect(screen.getByText(/· #2 CLB/)).toBeInTheDocument()
      expect(screen.getByText(/15\/01\/2024/)).toBeInTheDocument()
    })
  })

  it('renders quick stats: ELO, Win%, Trận', async () => {
    renderProfile()
    await waitFor(() => {
      expect(screen.getByText('ELO')).toBeInTheDocument()
      expect(screen.getByText('Win %')).toBeInTheDocument()
      expect(screen.getByText('Trận')).toBeInTheDocument()
      expect(screen.getAllByText('1350').length).toBeGreaterThanOrEqual(1)
      expect(screen.getByText('70%')).toBeInTheDocument()
      expect(screen.getByText('20')).toBeInTheDocument()
    })
  })

  it('renders tier progress bar with all tiers', async () => {
    renderProfile()
    await waitFor(() => {
      expect(screen.getByText('Tiến độ lên hạng')).toBeInTheDocument()
      expect(screen.getByText('Bronze')).toBeInTheDocument()
      // Silver appears in both tier badge and progress bar
      expect(screen.getAllByText('Silver').length).toBeGreaterThanOrEqual(1)
      expect(screen.getByText('Gold')).toBeInTheDocument()
      expect(screen.getByText('Platinum')).toBeInTheDocument()
      expect(screen.getByText('Diamond')).toBeInTheDocument()
    })
  })

  it('shows points remaining to next tier', async () => {
    renderProfile()
    await waitFor(() => {
      // 1400 - 1350 = 50 points to Gold
      expect(screen.getByText('50')).toBeInTheDocument()
      expect(screen.getByText(/điểm để lên/)).toBeInTheDocument()
    })
  })

  it('renders ELO sparkline chart section', async () => {
    renderProfile()
    await waitFor(() => {
      expect(screen.getByText('Biểu đồ phong độ')).toBeInTheDocument()
      // Sparkline SVG should be rendered (3 recent matches = enough data)
      expect(screen.getByRole('img', { name: 'Sparkline chart' })).toBeInTheDocument()
    })
  })

  it('renders detailed stats section', async () => {
    renderProfile()
    await waitFor(() => {
      expect(screen.getByText('Thống kê chi tiết')).toBeInTheDocument()
      expect(screen.getByText('Trận thắng')).toBeInTheDocument()
      expect(screen.getByText('Trận thua')).toBeInTheDocument()
      expect(screen.getByText('Streak hiện tại')).toBeInTheDocument()
      expect(screen.getByText('ELO cao nhất')).toBeInTheDocument()
      expect(screen.getByText('Sân hay chơi')).toBeInTheDocument()
      expect(screen.getByText('Loại trận yêu thích')).toBeInTheDocument()
      // Values
      expect(screen.getByText('14')).toBeInTheDocument() // wins
      expect(screen.getByText('6')).toBeInTheDocument() // losses
      expect(screen.getByText('W2')).toBeInTheDocument() // streak
    })
  })

  it('renders golden partners section with empty state', async () => {
    renderProfile()
    await waitFor(() => {
      expect(screen.getByText('🤝 Đồng đội vàng')).toBeInTheDocument()
      expect(screen.getByText('Tỷ lệ thắng cao nhất')).toBeInTheDocument()
      expect(screen.getByText('Chưa có dữ liệu đồng đội')).toBeInTheDocument()
    })
  })

  it('renders nemeses section with empty state', async () => {
    renderProfile()
    await waitFor(() => {
      expect(screen.getByText('⚔️ Khắc tinh')).toBeInTheDocument()
      expect(screen.getByText('Hay thua trước')).toBeInTheDocument()
      expect(screen.getByText('Chưa có khắc tinh nào — bạn đang chơi tốt!')).toBeInTheDocument()
    })
  })

  it('renders page header with edit and settings buttons', async () => {
    renderProfile()
    await waitFor(() => {
      expect(screen.getByText('Trang cá nhân')).toBeInTheDocument()
      expect(screen.getByText('Chỉnh sửa')).toBeInTheDocument()
    })
  })

  it('calls getUserProfile and getLeaderboard on mount', async () => {
    renderProfile()
    await waitFor(() => {
      expect(mockGetUserProfile).toHaveBeenCalledWith('user-1')
      expect(mockGetLeaderboard).toHaveBeenCalled()
    })
  })
})
