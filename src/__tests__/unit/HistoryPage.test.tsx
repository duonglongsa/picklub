import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import HistoryPage from '../../pages/HistoryPage'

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

// Mock match service
const mockGetMatchHistory = vi.fn()

vi.mock('../../services/matches', () => ({
  getMatchHistory: (...args: unknown[]) => mockGetMatchHistory(...args),
}))

// ============ Test data ============

const mockMatchData = [
  {
    id: 'm1',
    played_at: '2024-04-01T10:00:00Z',
    mode: 'SINGLES' as const,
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
  },
  {
    id: 'm2',
    played_at: '2024-03-28T10:00:00Z',
    mode: 'DOUBLES' as const,
    created_at: '2024-03-28T10:00:00Z',
    match_players: [
      {
        id: 'mp3',
        match_id: 'm2',
        user_id: 'user-1',
        team: 'TEAM_A' as const,
        is_winner: true,
        elo_before: 1325,
        elo_after: 1340,
        elo_change: 15,
        profiles: { full_name: 'Nguyễn Văn Thắng', email: 'thang@test.com', elo_rating: 1350 },
      },
      {
        id: 'mp4',
        match_id: 'm2',
        user_id: 'user-5',
        team: 'TEAM_A' as const,
        is_winner: true,
        elo_before: 1200,
        elo_after: 1215,
        elo_change: 15,
        profiles: { full_name: 'Phạm Quốc Bảo', email: 'bao@test.com', elo_rating: 1215 },
      },
      {
        id: 'mp5',
        match_id: 'm2',
        user_id: 'user-2',
        team: 'TEAM_B' as const,
        is_winner: false,
        elo_before: 1500,
        elo_after: 1485,
        elo_change: -15,
        profiles: { full_name: 'Trần Minh Đức', email: 'duc@test.com', elo_rating: 1485 },
      },
      {
        id: 'mp6',
        match_id: 'm2',
        user_id: 'user-4',
        team: 'TEAM_B' as const,
        is_winner: false,
        elo_before: 1400,
        elo_after: 1385,
        elo_change: -15,
        profiles: { full_name: 'Hoàng Anh Tuấn', email: 'tuan@test.com', elo_rating: 1385 },
      },
    ],
  },
  {
    id: 'm3',
    played_at: '2024-03-25T10:00:00Z',
    mode: 'SINGLES' as const,
    created_at: '2024-03-25T10:00:00Z',
    match_players: [
      {
        id: 'mp7',
        match_id: 'm3',
        user_id: 'user-1',
        team: 'TEAM_A' as const,
        is_winner: false,
        elo_before: 1345,
        elo_after: 1325,
        elo_change: -20,
        profiles: { full_name: 'Nguyễn Văn Thắng', email: 'thang@test.com', elo_rating: 1350 },
      },
      {
        id: 'mp8',
        match_id: 'm3',
        user_id: 'user-2',
        team: 'TEAM_B' as const,
        is_winner: true,
        elo_before: 1480,
        elo_after: 1500,
        elo_change: 20,
        profiles: { full_name: 'Trần Minh Đức', email: 'duc@test.com', elo_rating: 1500 },
      },
    ],
  },
]

function renderHistoryPage() {
  return render(
    <MemoryRouter>
      <HistoryPage />
    </MemoryRouter>
  )
}

describe('HistoryPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetMatchHistory.mockResolvedValue(mockMatchData)
  })

  it('shows loading state initially', () => {
    mockGetMatchHistory.mockReturnValue(new Promise(() => {}))
    renderHistoryPage()
    expect(screen.getByText('Đang tải dữ liệu...')).toBeInTheDocument()
  })

  it('shows error state when data fetch fails', async () => {
    mockGetMatchHistory.mockRejectedValue(new Error('Network error'))
    renderHistoryPage()
    await waitFor(() => {
      expect(
        screen.getByText('Không thể tải lịch sử trận đấu. Vui lòng thử lại.')
      ).toBeInTheDocument()
    })
  })

  it('renders page header with match summary', async () => {
    renderHistoryPage()
    await waitFor(() => {
      expect(screen.getByText('Lịch sử đấu')).toBeInTheDocument()
      expect(screen.getByText('3 trận đã ghi · 2T - 1B')).toBeInTheDocument()
    })
  })

  it('renders summary stat tiles', async () => {
    renderHistoryPage()
    await waitFor(() => {
      expect(screen.getByText('Tổng trận')).toBeInTheDocument()
      expect(screen.getByText('Tỷ lệ')).toBeInTheDocument()

      // Stat labels "Thắng"/"Thua" also appear in filter buttons and result chips
      // Verify stat tiles exist by checking the stat-label class elements
      const statLabels = document.querySelectorAll('.stat-label')
      const labelTexts = Array.from(statLabels).map((el) => el.textContent)
      expect(labelTexts).toContain('Thắng')
      expect(labelTexts).toContain('Thua')

      // Stat values
      const statValues = document.querySelectorAll('.stat-value')
      const valueTexts = Array.from(statValues).map((el) => el.textContent?.trim())
      expect(valueTexts).toContain('3')  // total
      expect(valueTexts).toContain('2')  // wins
      expect(valueTexts).toContain('1')  // losses
      expect(valueTexts).toContain('67%') // win rate
    })
  })

  it('renders filter segment controls', async () => {
    renderHistoryPage()
    await waitFor(() => {
      expect(screen.getByText('Tất cả')).toBeInTheDocument()
      // Filter buttons + result chips both contain these labels
      expect(screen.getAllByText('Thắng').length).toBeGreaterThanOrEqual(1)
      expect(screen.getAllByText('Thua').length).toBeGreaterThanOrEqual(1)
      // "Đơn" and "Đôi" appear in both filter and type chips
      expect(screen.getAllByText('Đơn').length).toBeGreaterThanOrEqual(1)
      expect(screen.getAllByText('Đôi').length).toBeGreaterThanOrEqual(1)
    })
  })

  it('renders opponent search input', async () => {
    renderHistoryPage()
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Lọc theo đối thủ...')).toBeInTheDocument()
    })
  })

  it('renders match table with correct columns', async () => {
    renderHistoryPage()
    await waitFor(() => {
      expect(screen.getByText('Ngày')).toBeInTheDocument()
      expect(screen.getByText('Loại')).toBeInTheDocument()
      expect(screen.getByText('Đồng đội')).toBeInTheDocument()
      expect(screen.getByText('Đối thủ')).toBeInTheDocument()
      expect(screen.getByText('Tỉ số')).toBeInTheDocument()
      expect(screen.getByText('ELO')).toBeInTheDocument()
      expect(screen.getByText('Kết quả')).toBeInTheDocument()
    })
  })

  it('renders match rows with correct data', async () => {
    renderHistoryPage()
    await waitFor(() => {
      // Dates formatted as dd/mm/yyyy
      expect(screen.getByText('01/04/2024')).toBeInTheDocument()
      expect(screen.getByText('28/03/2024')).toBeInTheDocument()
      expect(screen.getByText('25/03/2024')).toBeInTheDocument()

      // Opponent names (Trần Minh Đức appears in 2 matches)
      expect(screen.getByText('Lê Hoàng Nam')).toBeInTheDocument()
      expect(screen.getAllByText('Trần Minh Đức').length).toBe(2)

      // ELO changes
      expect(screen.getByText('+10')).toBeInTheDocument()
      expect(screen.getByText('+15')).toBeInTheDocument()
      expect(screen.getByText('-20')).toBeInTheDocument()
    })
  })

  it('shows teammate in doubles match', async () => {
    renderHistoryPage()
    await waitFor(() => {
      expect(screen.getByText('Phạm Quốc Bảo')).toBeInTheDocument()
    })
  })

  it('shows dash for teammate in singles match', async () => {
    renderHistoryPage()
    await waitFor(() => {
      // Singles matches should show "—" for teammate
      const dashes = screen.getAllByText('—')
      expect(dashes.length).toBeGreaterThanOrEqual(1)
    })
  })

  it('filters by wins when "Thắng" segment is clicked', async () => {
    renderHistoryPage()
    await waitFor(() => {
      expect(screen.getByText('01/04/2024')).toBeInTheDocument()
    })

    // Click the "Thắng" filter button (first one in the seg control)
    const segButtons = screen.getAllByText('Thắng')
    const filterButton = segButtons.find((el) => el.tagName === 'BUTTON')
    fireEvent.click(filterButton!)

    // Should only show winning matches (m1 and m2)
    expect(screen.getByText('01/04/2024')).toBeInTheDocument()
    expect(screen.getByText('28/03/2024')).toBeInTheDocument()
    // The losing match (m3) should not be visible
    expect(screen.queryByText('25/03/2024')).not.toBeInTheDocument()
  })

  it('filters by losses when "Thua" segment is clicked', async () => {
    renderHistoryPage()
    await waitFor(() => {
      expect(screen.getByText('25/03/2024')).toBeInTheDocument()
    })

    const segButtons = screen.getAllByText('Thua')
    const filterButton = segButtons.find((el) => el.tagName === 'BUTTON')
    fireEvent.click(filterButton!)

    // Should only show losing match (m3)
    expect(screen.getByText('25/03/2024')).toBeInTheDocument()
    expect(screen.queryByText('01/04/2024')).not.toBeInTheDocument()
    expect(screen.queryByText('28/03/2024')).not.toBeInTheDocument()
  })

  it('filters by opponent name', async () => {
    renderHistoryPage()
    await waitFor(() => {
      expect(screen.getByText('01/04/2024')).toBeInTheDocument()
    })

    const searchInput = screen.getByPlaceholderText('Lọc theo đối thủ...')
    fireEvent.change(searchInput, { target: { value: 'Lê Hoàng' } })

    // Only match m1 has opponent "Lê Hoàng Nam"
    expect(screen.getByText('01/04/2024')).toBeInTheDocument()
    expect(screen.queryByText('28/03/2024')).not.toBeInTheDocument()
    expect(screen.queryByText('25/03/2024')).not.toBeInTheDocument()
  })

  it('shows empty state when no matches', async () => {
    mockGetMatchHistory.mockResolvedValue([])
    renderHistoryPage()
    await waitFor(() => {
      expect(screen.getByText('Chưa có trận đấu nào')).toBeInTheDocument()
    })
  })

  it('shows "no results" when filter yields no matches', async () => {
    renderHistoryPage()
    await waitFor(() => {
      expect(screen.getByText('01/04/2024')).toBeInTheDocument()
    })

    const searchInput = screen.getByPlaceholderText('Lọc theo đối thủ...')
    fireEvent.change(searchInput, { target: { value: 'NonExistentPlayer' } })

    expect(screen.getByText('Không tìm thấy trận đấu phù hợp')).toBeInTheDocument()
  })

  it('calls getMatchHistory with current user id', async () => {
    renderHistoryPage()
    await waitFor(() => {
      expect(mockGetMatchHistory).toHaveBeenCalledWith('user-1')
    })
  })
})
