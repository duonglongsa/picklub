/**
 * Bug Condition Exploration Test — Dark mode renders light-only inline styles
 *
 * **Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 1.6**
 *
 * This test is EXPECTED TO FAIL on unfixed code — failure confirms the bug exists.
 * It encodes the expected (correct) behavior and will pass after the fix is implemented.
 *
 * Bug condition: when data-theme="dark" is set AND a component uses inline
 * var(--court-50) or var(--court-700), the bright light-mode colors appear
 * on dark backgrounds. Additionally, the Sidebar has no theme toggle for desktop users.
 */
import { render, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import * as fc from 'fast-check'
import DashboardPage from '../../pages/DashboardPage'
import LeaderboardPage from '../../pages/LeaderboardPage'
import RecordMatchPage from '../../pages/RecordMatchPage'
import { Sidebar } from '../../components/Sidebar'

// ============ Mocks ============

const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return { ...actual, useNavigate: () => mockNavigate }
})

const MOCK_USER_ID = 'user-1'

vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'user-1' },
    profile: {
      id: 'user-1',
      full_name: 'Nguyễn Văn Thắng',
      email: 'thang@test.com',
      role: 'MEMBER' as const,
      elo_rating: 1350,
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z',
    },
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

// Mock ClubSelector component to avoid nested context issues
vi.mock('../../components/ClubSelector', () => ({
  ClubSelector: () => null,
}))

// Mock Dashboard services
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

// Mock supabase for RecordMatchPage
vi.mock('../../lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        order: () =>
          Promise.resolve({
            data: [
              {
                id: 'user-1',
                full_name: 'Nguyễn Văn Thắng',
                email: 'thang@test.com',
                role: 'MEMBER',
                elo_rating: 1350,
                created_at: '2024-01-01T00:00:00Z',
                updated_at: '2024-01-01T00:00:00Z',
              },
              {
                id: 'user-2',
                full_name: 'Trần Minh Đức',
                email: 'duc@test.com',
                role: 'MEMBER',
                elo_rating: 1500,
                created_at: '2024-01-01T00:00:00Z',
                updated_at: '2024-01-01T00:00:00Z',
              },
              {
                id: 'user-3',
                full_name: 'Lê Hoàng Nam',
                email: 'nam@test.com',
                role: 'MEMBER',
                elo_rating: 1300,
                created_at: '2024-01-01T00:00:00Z',
                updated_at: '2024-01-01T00:00:00Z',
              },
            ],
            error: null,
          }),
      }),
    }),
    auth: {
      getSession: () => Promise.resolve({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }),
    },
  },
}))

// ============ Helpers ============

function setDarkMode() {
  document.documentElement.setAttribute('data-theme', 'dark')
}

function clearTheme() {
  document.documentElement.removeAttribute('data-theme')
}

// ============ Test Data Generators ============

/** Generate random stats for the current user's leaderboard entry */
const myLeaderboardStatsArb = fc.record({
  elo_rating: fc.integer({ min: 800, max: 2000 }),
  total_matches: fc.integer({ min: 1, max: 100 }),
  wins: fc.integer({ min: 0, max: 50 }),
  losses: fc.integer({ min: 0, max: 50 }),
  win_rate: fc.double({ min: 0, max: 100, noNaN: true }),
  current_streak: fc.constantFrom('W1', 'W2', 'W3', 'L1', 'L2', ''),
})

// ============ Shared mock data ============

const baseDashboardUserStats = {
  id: MOCK_USER_ID,
  full_name: 'Nguyễn Văn Thắng',
  email: 'thang@test.com',
  role: 'MEMBER',
  elo_rating: 1350,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-04-01T00:00:00Z',
  total_matches: 10,
  wins: 7,
  losses: 3,
  win_rate: 70,
  recent_matches: [],
}

const baseDashboardLeaderboard = [
  {
    rank: 1,
    user_id: MOCK_USER_ID,
    full_name: 'Nguyễn Văn Thắng',
    elo_rating: 1350,
    total_matches: 10,
    wins: 7,
    losses: 3,
    win_rate: 70,
    current_streak: 'W2',
  },
]

// ============ Tests ============

describe('Bug Condition: Dark mode renders light-only inline styles', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setDarkMode()
  })

  afterEach(() => {
    clearTheme()
  })

  /**
   * Property 1a: DashboardPage unread notifications in dark mode
   * Property 1a: DashboardPage notifications panel in dark mode
   * should render empty state without any inline var(--court-50) styles.
   *
   * **Validates: Requirements 1.1**
   */
  it('DashboardPage: unread notifications do NOT use inline var(--court-50) in dark mode', async () => {
    mockGetUserProfile.mockResolvedValue(baseDashboardUserStats)
    mockGetLeaderboard.mockResolvedValue(baseDashboardLeaderboard)
    mockGetRecentClubMatches.mockResolvedValue([])

    const { container, unmount } = render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    )

    // Wait for data to load
    await waitFor(() => {
      const headings = container.querySelectorAll('h3')
      const notifHeading = Array.from(headings).find(
        (h) => h.textContent === 'Thông báo'
      )
      expect(notifHeading).toBeTruthy()
    })

    // Find the "Thông báo" card — should show empty state
    const headings = container.querySelectorAll('h3')
    const notifHeading = Array.from(headings).find(
      (h) => h.textContent === 'Thông báo'
    )
    const notificationCard = notifHeading!.closest('.card')!

    // Verify empty state text is present
    expect(notificationCard.textContent).toContain('Chưa có thông báo mới')

    // Verify no inline var(--court-50) styles anywhere in the card
    const allElements = notificationCard.querySelectorAll('*')
    allElements.forEach((el) => {
      const inlineStyle = (el as HTMLElement).getAttribute('style') || ''
      expect(inlineStyle).not.toContain('var(--court-50)')
    })

    unmount()
  }, 30000)

  /**
   * Property 1b: LeaderboardPage current user row in dark mode
   * should NOT have inline style with var(--court-50) but instead use
   * a CSS class like .highlight-row
   *
   * Scoped PBT: fast-check generates random stats for the current user's
   * leaderboard entry (varying ELO, wins, losses, streak).
   *
   * **Validates: Requirements 1.2**
   */
  it('LeaderboardPage: current user row does NOT use inline var(--court-50) in dark mode', async () => {
    await fc.assert(
      fc.asyncProperty(
        myLeaderboardStatsArb,
        async (myStats) => {
          const leaderboardData = [
            {
              rank: 1,
              user_id: 'user-other',
              full_name: 'Top Player',
              elo_rating: 1600,
              total_matches: 30,
              wins: 22,
              losses: 8,
              win_rate: 73.3,
              current_streak: 'W5',
            },
            {
              rank: 2,
              user_id: MOCK_USER_ID,
              full_name: 'Nguyễn Văn Thắng',
              ...myStats,
            },
            {
              rank: 3,
              user_id: 'user-3',
              full_name: 'Third Player',
              elo_rating: 1200,
              total_matches: 10,
              wins: 5,
              losses: 5,
              win_rate: 50,
              current_streak: 'L1',
            },
          ]

          mockGetLeaderboard.mockResolvedValue(leaderboardData)

          const { container, unmount } = render(
            <MemoryRouter>
              <LeaderboardPage />
            </MemoryRouter>
          )

          // Wait for leaderboard to load — use container-scoped query
          await waitFor(() => {
            const table = container.querySelector('table.tbl')
            expect(table).not.toBeNull()
            const banSpans = container.querySelectorAll('span')
            const hasBan = Array.from(banSpans).some(
              (s) => s.textContent === '(bạn)'
            )
            expect(hasBan).toBe(true)
          })

          // Find the current user's row in the table
          const rows = container.querySelectorAll('table.tbl tbody tr')
          let foundMyRow = false

          rows.forEach((row) => {
            const el = row as HTMLElement
            if (el.textContent?.includes('(bạn)')) {
              foundMyRow = true
              const inlineStyle = el.getAttribute('style') || ''
              // Bug condition: inline style should NOT contain var(--court-50)
              expect(inlineStyle).not.toContain('var(--court-50)')
              // Expected: should have .highlight-row class
              expect(el.classList.contains('highlight-row')).toBe(true)
            }
          })

          expect(foundMyRow).toBe(true)
          unmount()
        }
      ),
      { numRuns: 5 }
    )
  }, 30000)

  /**
   * Property 1c: RecordMatchPage team panel in dark mode
   * should NOT have inline background: var(--court-50) and labels should NOT
   * have inline color: var(--court-700), but instead use CSS classes
   * .team-panel and .team-panel-label
   *
   * **Validates: Requirements 1.4, 1.5**
   */
  it('RecordMatchPage: team panel does NOT use inline var(--court-50) / var(--court-700) in dark mode', async () => {
    const { container } = render(
      <MemoryRouter>
        <RecordMatchPage />
      </MemoryRouter>
    )

    // Wait for players to load and team panel to render
    await waitFor(() => {
      const labels = container.querySelectorAll('.label')
      const teamLabel = Array.from(labels).find(
        (l) => l.textContent === 'Đội A'
      )
      expect(teamLabel).toBeTruthy()
    })

    // Find the "Đội A" label
    const labels = container.querySelectorAll('.label')
    const teamLabel = Array.from(labels).find(
      (l) => l.textContent === 'Đội A'
    ) as HTMLElement

    // Walk up to find the panel div with the background style (has border-radius) or .team-panel class
    let panelDiv: HTMLElement | null = teamLabel
    while (panelDiv && !panelDiv.getAttribute('style')?.includes('border-radius') && !panelDiv.classList.contains('team-panel')) {
      panelDiv = panelDiv.parentElement
    }

    expect(panelDiv).not.toBeNull()

    if (panelDiv) {
      const panelStyle = panelDiv.getAttribute('style') || ''
      // Bug condition: should NOT have inline var(--court-50) background
      expect(panelStyle).not.toContain('var(--court-50)')
      // Expected: should have .team-panel class
      expect(panelDiv.classList.contains('team-panel')).toBe(true)
    }

    // Check the "Đội A" label does NOT have inline color: var(--court-700)
    const labelStyle = teamLabel.getAttribute('style') || ''
    expect(labelStyle).not.toContain('var(--court-700)')
    // Expected: should have .team-panel-label class
    expect(teamLabel.classList.contains('team-panel-label')).toBe(true)
  })

  /**
   * Property 1d: Sidebar should render a theme toggle button
   * (will fail on unfixed code since Sidebar has no toggle)
   *
   * **Validates: Requirements 1.6**
   */
  it('Sidebar: renders a theme toggle button for desktop users', () => {
    const { container } = render(
      <MemoryRouter>
        <Sidebar />
      </MemoryRouter>
    )

    // The Sidebar should have a theme toggle button
    const themeToggle = container.querySelector('.theme-toggle')
    expect(themeToggle).not.toBeNull()

    // The toggle should have a title indicating theme switching
    const toggleButton = container.querySelector(
      'button[title="Chế độ sáng"], button[title="Chế độ tối"]'
    )
    expect(toggleButton).not.toBeNull()
  })
})
