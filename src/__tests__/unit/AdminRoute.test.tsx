import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import AdminRoute from '../../components/AdminRoute'

// Mock useAuth
const mockUseAuth = vi.fn()
vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}))

// Mock useClub
const mockUseClub = vi.fn()
vi.mock('../../contexts/ClubContext', () => ({
  useClub: () => mockUseClub(),
}))

function renderWithRouter(initialRoute = '/admin') {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <Routes>
        <Route path="/login" element={<div>Login Page</div>} />
        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<div>Admin Content</div>} />
        </Route>
      </Routes>
    </MemoryRouter>
  )
}

describe('AdminRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows loading indicator while auth is loading', () => {
    mockUseAuth.mockReturnValue({ user: null, loading: true })
    mockUseClub.mockReturnValue({ isAdmin: false, loading: false })

    renderWithRouter()

    expect(screen.getByText('Đang tải...')).toBeInTheDocument()
    expect(screen.queryByText('Admin Content')).not.toBeInTheDocument()
    expect(screen.queryByText('Login Page')).not.toBeInTheDocument()
  })

  it('shows loading indicator while club context is loading', () => {
    mockUseAuth.mockReturnValue({ user: { id: 'user-1' }, loading: false })
    mockUseClub.mockReturnValue({ isAdmin: false, loading: true })

    renderWithRouter()

    expect(screen.getByText('Đang tải...')).toBeInTheDocument()
    expect(screen.queryByText('Admin Content')).not.toBeInTheDocument()
  })

  it('redirects to /login when user is not authenticated', () => {
    mockUseAuth.mockReturnValue({ user: null, loading: false })
    mockUseClub.mockReturnValue({ isAdmin: false, loading: false })

    renderWithRouter()

    expect(screen.getByText('Login Page')).toBeInTheDocument()
    expect(screen.queryByText('Admin Content')).not.toBeInTheDocument()
  })

  it('shows unauthorized message when user is not admin in active club', () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', email: 'member@example.com' },
      loading: false,
    })
    mockUseClub.mockReturnValue({ isAdmin: false, loading: false })

    renderWithRouter()

    expect(screen.getByText('Không có quyền truy cập')).toBeInTheDocument()
    expect(screen.queryByText('Admin Content')).not.toBeInTheDocument()
    expect(screen.queryByText('Login Page')).not.toBeInTheDocument()
  })

  it('renders child routes when user is admin in active club', () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'admin-1', email: 'admin@example.com' },
      loading: false,
    })
    mockUseClub.mockReturnValue({ isAdmin: true, loading: false })

    renderWithRouter()

    expect(screen.getByText('Admin Content')).toBeInTheDocument()
    expect(screen.queryByText('Login Page')).not.toBeInTheDocument()
    expect(screen.queryByText('Không có quyền truy cập')).not.toBeInTheDocument()
  })

  it('shows unauthorized when user has no active club (isAdmin is false)', () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'user-2', email: 'test@example.com' },
      loading: false,
    })
    mockUseClub.mockReturnValue({ isAdmin: false, loading: false })

    renderWithRouter()

    expect(screen.getByText('Không có quyền truy cập')).toBeInTheDocument()
    expect(screen.queryByText('Admin Content')).not.toBeInTheDocument()
  })
})
