import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import DashboardPage from '../../pages/DashboardPage'

// Mock useNavigate
const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return { ...actual, useNavigate: () => mockNavigate }
})

// Mock useAuth
const mockUser = { id: 'user-1' }
const mockProfile = {
  id: 'user-1',
  full_name: 'Nguyễn Văn Thắng',
  email: 'thang@test.com',
  role: 'MEMBER' as const,
  elo_rating: 1350,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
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
const mockGetRecentClubMatches = vi.fn()

vi.mock('../../services/leaderboard', () => ({
  getUserProfile: (...args: unknown[]) => mockGetUserProfile(...args),
  getLeaderboard: (...args: unknown[]) => mockGetLeaderboard(...args),
}))

vi.mock('../../services/matches', () => ({
  getRecentClubMatches: (...args: unknown[]) => mockGetRecentClubMatches(...args),
}))

// ============ Test data ============

const mockUserStats = {
  id: 'user-1',
  full_name: 'Nguyễn Văn Thắng',
  email: 'thang@test.com',
  role: 'MEMBER',
  elo_rating: 1350,
  created_at: '2024-01-01T00:00:00Z',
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
  {
    rank: 3,
    user_id: 'user-3',
    full_name: 'Lê Hoàng Nam',
    elo_rating: 1300,
    total_matches: 15,
    wins: 8,
    losses: 7,
    win_rate: 53.3,
    current_streak: 'L1',
  },
]

const mockRecentMatchesData = [
  {
    id: 'm1',
    played_at: '2024-04-01T10:00:00Z',
    mode: 'SINGLES' as const,
    status: 'APPROVED' as const,
    court: null,
    created_by: 'user-1',
    created_at: '2024-04-01T10:00:00Z',
    match_players: [
      {
        id: 'mp1',
        match_id: 'm1',
        user_id: 'user-1',
        team: 'TEAM_A' as const,
        is_winner: true,
        elo_before: 1340,
        elo_after: 1350,
        elo_change: 10,
        profiles: { full_name: 'Nguyễn Văn Thắng', email: 'thang@test.com', elo_rating: 1350 },
      },
      {
        id: 'mp2',
        match_id: 'm1',
        user_id: 'user-3',
        team: 'TEAM_B' as const,
        is_winner: false,
        elo_before: 1310,
        elo_after: 1300,
        elo_change: -10,
        profiles: { full_name: 'Lê Hoàng Nam', email: 'nam@test.com', elo_rating: 1300 },
      },
    ],
    match_sets: [
      { id: 'ms1', match_id: 'm1', set_number: 1, team_a_score: 11, team_b_score: 7 },
      { id: 'ms2', match_id: 'm1', set_number: 2, team_a_score: 11, team_b_score: 9 },
    ],
  },
]

function renderDashboard() {
  return render(
    <MemoryRouter>
      <DashboardPage />
    </MemoryRouter>
  )
}

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetUserProfile.mockResolvedValue(mockUserStats)
    mockGetLeaderboard.mockResolvedValue(mockLeaderboardData)
    mockGetRecentClubMatches.mockResolvedValue(mockRecentMatchesData)
  })

  it('shows loading state initially', () => {
    // Make the promise never resolve to keep loading state
    mockGetUserProfile.mockReturnValue(new Promise(() => {}))
    mockGetLeaderboard.mockReturnValue(new Promise(() => {}))
    mockGetRecentClubMatches.mockReturnValue(new Promise(() => {}))

    renderDashboard()
    expect(screen.getByText('Đang tải dữ liệu...')).toBeInTheDocument()
  })

  it('renders greeting with user first name', async () => {
    renderDashboard()
    await waitFor(() => {
      expect(screen.getByText(/Chào, Thắng 👋/)).toBeInTheDocument()
    })
  })

  it('renders 4 stat tiles: ELO, Hạng CLB, Tỷ lệ thắng, Streak', async () => {
    renderDashboard()
    await waitFor(() => {
      expect(screen.getByText('ELO hiện tại')).toBeInTheDocument()
      expect(screen.getByText('Hạng CLB')).toBeInTheDocument()
      expect(screen.getByText('Tỷ lệ thắng')).toBeInTheDocument()
      expect(screen.getByText('Streak')).toBeInTheDocument()

      // ELO value appears in stat tile, sparkline stats, and top CLB sidebar
      expect(screen.getAllByText('1350').length).toBeGreaterThanOrEqual(1)
      // Rank
      expect(screen.getByText('#2')).toBeInTheDocument()
      // Win rate
      expect(screen.getByText('70%')).toBeInTheDocument()
      // Streak value
      expect(screen.getByText(/W2/)).toBeInTheDocument()
    })
  })

  it('renders ELO sparkline section with stats', async () => {
    renderDashboard()
    await waitFor(() => {
      expect(screen.getByText(/Phong độ ELO/)).toBeInTheDocument()
      expect(screen.getByText('Cao nhất')).toBeInTheDocument()
      expect(screen.getByText('Thấp nhất')).toBeInTheDocument()
    })
  })

  it('renders notifications panel with empty state', async () => {
    renderDashboard()
    await waitFor(() => {
      expect(screen.getByText('Thông báo')).toBeInTheDocument()
      expect(screen.getByText('Chưa có thông báo mới')).toBeInTheDocument()
    })
  })

  it('renders recent club matches', async () => {
    renderDashboard()
    await waitFor(() => {
      expect(screen.getByText('Trận đấu gần nhất')).toBeInTheDocument()
      // Club-wide view shows both teams' player names
      expect(screen.getAllByText('Nguyễn Văn Thắng').length).toBeGreaterThanOrEqual(1)
      expect(screen.getAllByText('Lê Hoàng Nam').length).toBeGreaterThanOrEqual(1)
    })
  })

  it('renders top CLB sidebar with top 5 players', async () => {
    renderDashboard()
    await waitFor(() => {
      expect(screen.getByText('Top CLB')).toBeInTheDocument()
      expect(screen.getByText('Trần Minh Đức')).toBeInTheDocument()
      expect(screen.getByText(/\(bạn\)/)).toBeInTheDocument()
    })
  })

  it('renders quick action button "Ghi kết quả"', async () => {
    renderDashboard()
    await waitFor(() => {
      expect(screen.getByText('Ghi kết quả')).toBeInTheDocument()
    })
  })

  it('navigates to /record when "Ghi kết quả" is clicked', async () => {
    renderDashboard()
    await waitFor(() => {
      expect(screen.getByText('Ghi kết quả')).toBeInTheDocument()
    })
    fireEvent.click(screen.getByText('Ghi kết quả'))
    expect(mockNavigate).toHaveBeenCalledWith('/record')
  })

  it('navigates to /history when "Xem tất cả →" is clicked', async () => {
    renderDashboard()
    await waitFor(() => {
      expect(screen.getByText('Xem tất cả →')).toBeInTheDocument()
    })
    fireEvent.click(screen.getByText('Xem tất cả →'))
    expect(mockNavigate).toHaveBeenCalledWith('/history')
  })

  it('navigates to /leaderboard when "BXH →" is clicked', async () => {
    renderDashboard()
    await waitFor(() => {
      expect(screen.getByText('BXH →')).toBeInTheDocument()
    })
    fireEvent.click(screen.getByText('BXH →'))
    expect(mockNavigate).toHaveBeenCalledWith('/leaderboard')
  })

  it('shows error state when data fetch fails', async () => {
    mockGetUserProfile.mockRejectedValue(new Error('Network error'))
    renderDashboard()
    await waitFor(() => {
      expect(screen.getByText('Không thể tải dữ liệu. Vui lòng thử lại.')).toBeInTheDocument()
    })
  })

  it('shows ELO change from last match in accent tile', async () => {
    renderDashboard()
    await waitFor(() => {
      expect(screen.getByText(/\+10 sau trận gần nhất/)).toBeInTheDocument()
    })
  })
})
