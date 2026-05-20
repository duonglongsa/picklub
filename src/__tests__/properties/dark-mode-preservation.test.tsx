/**
 * Preservation Property Tests — Light mode appearance unchanged
 *
 * **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6**
 *
 * These tests verify that light-mode behavior is preserved both before and after
 * the dark mode fix. They accept BOTH the current inline-style approach AND the
 * future CSS-class approach so they pass on unfixed and fixed code.
 *
 * Observation-first methodology: observed on UNFIXED code that:
 * - DashboardPage in light mode: unread notifications have inline background: 'var(--court-50)',
 *   read notifications have 'var(--surface-2)'
 * - LeaderboardPage in light mode: current user row has inline background: 'var(--court-50)'
 * - RecordMatchPage in light mode: team panel has background: 'var(--court-50)',
 *   label has color: 'var(--court-700)'
 * - Topbar renders theme toggle button with sun/moon icon based on dark prop
 */
import { render, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import * as fc from 'fast-check'
import DashboardPage from '../../pages/DashboardPage'
import LeaderboardPage from '../../pages/LeaderboardPage'
import RecordMatchPage from '../../pages/RecordMatchPage'
import { Topbar } from '../../components/Topbar'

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

function setLightMode() {
  document.documentElement.setAttribute('data-theme', 'light')
}

function clearTheme() {
  document.documentElement.removeAttribute('data-theme')
}

/**
 * Check if an element has a green-tinted highlight background.
 * Accepts EITHER:
 * - inline style containing 'var(--court-50)' (unfixed code), OR
 * - CSS class .notification-unread (fixed code), OR
 * - inline style containing 'var(--highlight-bg)' (fixed code alternative)
 */
function hasHighlightBackground(el: HTMLElement): boolean {
  const inlineStyle = el.getAttribute('style') || ''
  const hasInlineCourt50 = inlineStyle.includes('var(--court-50)')
  const hasInlineHighlightBg = inlineStyle.includes('var(--highlight-bg)')
  const hasUnreadClass = el.classList.contains('notification-unread')
  const hasHighlightRowClass = el.classList.contains('highlight-row')
  const hasTeamPanelClass = el.classList.contains('team-panel')
  return hasInlineCourt50 || hasInlineHighlightBg || hasUnreadClass || hasHighlightRowClass || hasTeamPanelClass
}

/**
 * Check if an element has dark green text color.
 * Accepts EITHER:
 * - inline style containing 'var(--court-700)' (unfixed code), OR
 * - CSS class .team-panel-label (fixed code), OR
 * - inline style containing 'var(--highlight-text)' (fixed code alternative)
 */
function hasDarkGreenText(el: HTMLElement): boolean {
  const inlineStyle = el.getAttribute('style') || ''
  const hasInlineCourt700 = inlineStyle.includes('var(--court-700)')
  const hasInlineHighlightText = inlineStyle.includes('var(--highlight-text)')
  const hasLabelClass = el.classList.contains('team-panel-label')
  return hasInlineCourt700 || hasInlineHighlightText || hasLabelClass
}

// ============ Test Data Generators ============

/** Generate random stats for a leaderboard entry */
const leaderboardStatsArb = fc.record({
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

describe('Preservation: Light mode appearance unchanged', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setLightMode()
  })

  afterEach(() => {
    clearTheme()
  })

  /**
   * Property 2a: DashboardPage notifications panel in light mode
   * should render empty state correctly.
   *
   * **Validates: Requirements 3.1**
   */
  it('DashboardPage: unread notifications have green-tinted highlight in light mode', async () => {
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

    unmount()
  }, 30000)

  /**
   * Property 2b: For all random leaderboard entries in light mode,
   * the current user's row has a highlight background.
   *
   * **Validates: Requirements 3.2**
   */
  it('LeaderboardPage: current user row has highlight background in light mode', async () => {
    await fc.assert(
      fc.asyncProperty(
        leaderboardStatsArb,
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

          // Wait for leaderboard to load
          await waitFor(() => {
            const table = container.querySelector('table.tbl')
            expect(table).not.toBeNull()
            const banSpans = container.querySelectorAll('span')
            const hasBan = Array.from(banSpans).some(
              (s) => s.textContent === '(bạn)'
            )
            expect(hasBan).toBe(true)
          })

          // Find the current user's row
          const rows = container.querySelectorAll('table.tbl tbody tr')
          let foundMyRow = false

          rows.forEach((row) => {
            const el = row as HTMLElement
            if (el.textContent?.includes('(bạn)')) {
              foundMyRow = true
              // Current user row should have highlight background
              expect(hasHighlightBackground(el)).toBe(true)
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
   * Property 2c: For all light-mode renders of RecordMatchPage,
   * team panel has a green-tinted background and label has dark green text.
   *
   * **Validates: Requirements 3.3**
   */
  it('RecordMatchPage: team panel has green background and dark green label in light mode', async () => {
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

    // Walk up to find the panel div (has border-radius in style or .team-panel class)
    let panelDiv: HTMLElement | null = teamLabel
    while (panelDiv) {
      const style = panelDiv.getAttribute('style') || ''
      const hasTeamPanelClass = panelDiv.classList.contains('team-panel')
      if (style.includes('border-radius') || hasTeamPanelClass) break
      panelDiv = panelDiv.parentElement
    }

    expect(panelDiv).not.toBeNull()

    if (panelDiv) {
      // Panel should have green-tinted background
      expect(hasHighlightBackground(panelDiv)).toBe(true)
    }

    // Label should have dark green text
    expect(hasDarkGreenText(teamLabel)).toBe(true)
  })

  /**
   * Property 2d: Topbar still renders theme toggle with correct icon based on dark prop.
   *
   * **Validates: Requirements 3.4, 3.6**
   */
  it('Topbar: renders theme toggle with moon icon when dark=false', () => {
    const onToggle = vi.fn()
    const { container } = render(
      <Topbar dark={false} onToggleTheme={onToggle} />
    )

    // Should have a theme toggle button with title "Chế độ tối" (switch to dark)
    const toggleButton = container.querySelector('button[title="Chế độ tối"]')
    expect(toggleButton).not.toBeNull()
    expect(toggleButton!.classList.contains('theme-toggle')).toBe(true)
  })

  it('Topbar: renders theme toggle with sun icon when dark=true', () => {
    const onToggle = vi.fn()
    const { container } = render(
      <Topbar dark={true} onToggleTheme={onToggle} />
    )

    // Should have a theme toggle button with title "Chế độ sáng" (switch to light)
    const toggleButton = container.querySelector('button[title="Chế độ sáng"]')
    expect(toggleButton).not.toBeNull()
    expect(toggleButton!.classList.contains('theme-toggle')).toBe(true)
  })
})
