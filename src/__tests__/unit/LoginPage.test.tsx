import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import LoginPage from '../../pages/LoginPage'

// Mock useNavigate
const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return { ...actual, useNavigate: () => mockNavigate }
})

// Mock useAuth — use a mutable ref so tests can change `user` mid-render
let mockUser: { id: string } | null = null
const mockSignIn = vi.fn()
const mockSignUp = vi.fn()

vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({
    signIn: mockSignIn,
    signUp: mockSignUp,
    user: mockUser,
    session: null,
    profile: null,
    loading: false,
    signOut: vi.fn(),
  }),
}))

function renderLoginPage() {
  return render(
    <MemoryRouter>
      <LoginPage />
    </MemoryRouter>
  )
}

/** Get the submit button (type="submit") */
function getSubmitButton() {
  const form = document.querySelector('form')!
  return form.querySelector('button[type="submit"]') as HTMLButtonElement
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUser = null
  })

  it('renders login mode by default', () => {
    renderLoginPage()
    expect(screen.getByText('Chào mừng trở lại')).toBeInTheDocument()
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/mật khẩu/i)).toBeInTheDocument()
    expect(screen.getByText('Ghi nhớ đăng nhập')).toBeInTheDocument()
    expect(screen.queryByLabelText(/họ và tên/i)).not.toBeInTheDocument()
  })

  it('toggles to register mode', () => {
    renderLoginPage()
    const segButtons = document.querySelectorAll('.seg button')
    fireEvent.click(segButtons[1]) // "Đăng ký" toggle
    expect(screen.getByText('Tạo tài khoản mới')).toBeInTheDocument()
    expect(screen.getByLabelText(/họ và tên/i)).toBeInTheDocument()
    expect(screen.queryByText('Ghi nhớ đăng nhập')).not.toBeInTheDocument()
  })

  it('toggles back to login mode', () => {
    renderLoginPage()
    const segButtons = document.querySelectorAll('.seg button')
    fireEvent.click(segButtons[1]) // switch to register
    fireEvent.click(segButtons[0]) // switch back to login
    expect(screen.getByText('Chào mừng trở lại')).toBeInTheDocument()
  })

  it('clears error when switching modes', async () => {
    mockSignIn.mockResolvedValue({ error: new Error('Invalid login credentials') })
    renderLoginPage()

    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'test@test.com' } })
    fireEvent.change(screen.getByLabelText(/mật khẩu/i), { target: { value: 'password' } })
    fireEvent.submit(getSubmitButton())

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument()
    })

    const segButtons = document.querySelectorAll('.seg button')
    fireEvent.click(segButtons[1]) // switch to register
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('calls signIn on successful login', async () => {
    mockSignIn.mockResolvedValue({ error: null })
    renderLoginPage()

    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'user@test.com' } })
    fireEvent.change(screen.getByLabelText(/mật khẩu/i), { target: { value: 'secret123' } })
    fireEvent.submit(getSubmitButton())

    await waitFor(() => {
      expect(mockSignIn).toHaveBeenCalledWith('user@test.com', 'secret123')
    })
  })

  it('redirects when user becomes authenticated', () => {
    mockUser = { id: 'user-1' }
    renderLoginPage()

    expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true })
  })

  it('displays error on failed login', async () => {
    mockSignIn.mockResolvedValue({ error: new Error('Invalid login credentials') })
    renderLoginPage()

    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'bad@test.com' } })
    fireEvent.change(screen.getByLabelText(/mật khẩu/i), { target: { value: 'wrong' } })
    fireEvent.submit(getSubmitButton())

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Invalid login credentials')
    })
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('calls signUp on successful registration', async () => {
    mockSignUp.mockResolvedValue({ error: null })
    renderLoginPage()

    const segButtons = document.querySelectorAll('.seg button')
    fireEvent.click(segButtons[1]) // switch to register

    fireEvent.change(screen.getByLabelText(/họ và tên/i), { target: { value: 'Nguyễn Văn A' } })
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'new@test.com' } })
    fireEvent.change(screen.getByLabelText(/mật khẩu/i), { target: { value: 'pass1234' } })
    fireEvent.submit(getSubmitButton())

    await waitFor(() => {
      expect(mockSignUp).toHaveBeenCalledWith('new@test.com', 'pass1234', 'Nguyễn Văn A')
    })
  })

  it('displays error on failed registration', async () => {
    mockSignUp.mockResolvedValue({ error: new Error('User already registered') })
    renderLoginPage()

    const segButtons = document.querySelectorAll('.seg button')
    fireEvent.click(segButtons[1]) // switch to register

    fireEvent.change(screen.getByLabelText(/họ và tên/i), { target: { value: 'Test User' } })
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'dup@test.com' } })
    fireEvent.change(screen.getByLabelText(/mật khẩu/i), { target: { value: 'pass1234' } })
    fireEvent.submit(getSubmitButton())

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('User already registered')
    })
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('shows validation error when registering without full name', async () => {
    renderLoginPage()

    const segButtons = document.querySelectorAll('.seg button')
    fireEvent.click(segButtons[1]) // switch to register

    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'test@test.com' } })
    fireEvent.change(screen.getByLabelText(/mật khẩu/i), { target: { value: 'pass1234' } })
    fireEvent.change(screen.getByLabelText(/họ và tên/i), { target: { value: '   ' } })
    fireEvent.submit(getSubmitButton())

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Vui lòng nhập họ và tên')
    })
    expect(mockSignUp).not.toHaveBeenCalled()
  })

  it('renders the branding art section', () => {
    renderLoginPage()
    expect(screen.getByText('Picklub')).toBeInTheDocument()
    expect(screen.getByText('Cộng đồng.')).toBeInTheDocument()
  })

  it('disables submit button while loading', async () => {
    mockSignIn.mockImplementation(() => new Promise(() => {}))
    renderLoginPage()

    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'test@test.com' } })
    fireEvent.change(screen.getByLabelText(/mật khẩu/i), { target: { value: 'pass' } })
    fireEvent.submit(getSubmitButton())

    await waitFor(() => {
      expect(getSubmitButton()).toBeDisabled()
      expect(getSubmitButton()).toHaveTextContent('Đang xử lý...')
    })
  })
})
