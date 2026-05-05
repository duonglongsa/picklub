import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { AuthProvider, useAuth } from '../../contexts/AuthContext'

// Mock the supabase client
const mockGetSession = vi.fn()
const mockOnAuthStateChange = vi.fn()
const mockSignInWithPassword = vi.fn()
const mockSignUp = vi.fn()
const mockSignOut = vi.fn()
const mockSelectSingle = vi.fn()
const mockEq = vi.fn(() => ({ single: mockSelectSingle }))
const mockSelect = vi.fn(() => ({ eq: mockEq }))
const mockFrom = vi.fn((_table?: string) => ({ select: mockSelect }))

vi.mock('../../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: () => mockGetSession(),
      onAuthStateChange: (cb: unknown) => mockOnAuthStateChange(cb),
      signInWithPassword: (params: unknown) => mockSignInWithPassword(params),
      signUp: (params: unknown) => mockSignUp(params),
      signOut: () => mockSignOut(),
    },
    from: (table: string) => mockFrom(table),
  },
}))

function wrapper({ children }: { children: ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>
}

describe('AuthContext', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    // Default: no session
    mockGetSession.mockResolvedValue({ data: { session: null } })
    mockOnAuthStateChange.mockReturnValue({
      data: { subscription: { unsubscribe: vi.fn() } },
    })
  })

  it('provides initial loading state and resolves to no user when no session', async () => {
    const { result } = renderHook(() => useAuth(), { wrapper })

    // Initially loading
    expect(result.current.loading).toBe(true)

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    expect(result.current.user).toBeNull()
    expect(result.current.session).toBeNull()
    expect(result.current.profile).toBeNull()
  })

  it('loads existing session and fetches profile on mount', async () => {
    const mockUser = { id: 'user-123', email: 'test@example.com' }
    const mockSession = { user: mockUser, access_token: 'token' }
    const mockProfile = {
      id: 'user-123',
      full_name: 'Test User',
      email: 'test@example.com',
      role: 'MEMBER' as const,
      elo_rating: 1200,
      created_at: '2024-01-01',
      updated_at: '2024-01-01',
    }

    mockGetSession.mockResolvedValue({ data: { session: mockSession } })
    mockSelectSingle.mockResolvedValue({ data: mockProfile, error: null })

    const { result } = renderHook(() => useAuth(), { wrapper })

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    expect(result.current.user).toEqual(mockUser)
    expect(result.current.session).toEqual(mockSession)
    expect(result.current.profile).toEqual(mockProfile)
    expect(mockFrom).toHaveBeenCalledWith('profiles')
  })

  it('calls signInWithPassword on signIn', async () => {
    mockSignInWithPassword.mockResolvedValue({ error: null })

    const { result } = renderHook(() => useAuth(), { wrapper })

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    let signInResult: { error: Error | null } | undefined
    await act(async () => {
      signInResult = await result.current.signIn('test@example.com', 'password123')
    })

    expect(mockSignInWithPassword).toHaveBeenCalledWith({
      email: 'test@example.com',
      password: 'password123',
    })
    expect(signInResult?.error).toBeNull()
  })

  it('returns error on signIn failure', async () => {
    mockSignInWithPassword.mockResolvedValue({
      error: { message: 'Invalid login credentials' },
    })

    const { result } = renderHook(() => useAuth(), { wrapper })

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    let signInResult: { error: Error | null } | undefined
    await act(async () => {
      signInResult = await result.current.signIn('test@example.com', 'wrong')
    })

    expect(signInResult?.error).toBeInstanceOf(Error)
    expect(signInResult?.error?.message).toBe('Invalid login credentials')
  })

  it('calls signUp with full_name in metadata', async () => {
    mockSignUp.mockResolvedValue({ error: null })

    const { result } = renderHook(() => useAuth(), { wrapper })

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    let signUpResult: { error: Error | null } | undefined
    await act(async () => {
      signUpResult = await result.current.signUp('new@example.com', 'password123', 'New User')
    })

    expect(mockSignUp).toHaveBeenCalledWith({
      email: 'new@example.com',
      password: 'password123',
      options: {
        data: { full_name: 'New User' },
      },
    })
    expect(signUpResult?.error).toBeNull()
  })

  it('calls supabase signOut on signOut', async () => {
    mockSignOut.mockResolvedValue({ error: null })

    const { result } = renderHook(() => useAuth(), { wrapper })

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    await act(async () => {
      await result.current.signOut()
    })

    expect(mockSignOut).toHaveBeenCalled()
  })

  it('sets up onAuthStateChange listener and cleans up on unmount', async () => {
    const mockUnsubscribe = vi.fn()
    mockOnAuthStateChange.mockReturnValue({
      data: { subscription: { unsubscribe: mockUnsubscribe } },
    })

    const { unmount } = renderHook(() => useAuth(), { wrapper })

    await waitFor(() => {
      expect(mockOnAuthStateChange).toHaveBeenCalled()
    })

    unmount()
    expect(mockUnsubscribe).toHaveBeenCalled()
  })

  it('throws error when useAuth is used outside AuthProvider', () => {
    // Suppress console.error for this test since React will log the error
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => {
      renderHook(() => useAuth())
    }).toThrow('useAuth must be used within an AuthProvider')

    consoleSpy.mockRestore()
  })

  it('updates state when onAuthStateChange fires SIGNED_IN', async () => {
    let authChangeCallback: ((event: string, session: unknown) => void) | null = null

    mockOnAuthStateChange.mockImplementation((cb: (event: string, session: unknown) => void) => {
      authChangeCallback = cb
      return { data: { subscription: { unsubscribe: vi.fn() } } }
    })

    const mockUser = { id: 'user-456', email: 'signed-in@example.com' }
    const mockSession = { user: mockUser, access_token: 'new-token' }
    const mockProfile = {
      id: 'user-456',
      full_name: 'Signed In User',
      email: 'signed-in@example.com',
      role: 'ADMIN' as const,
      elo_rating: 1500,
      created_at: '2024-01-01',
      updated_at: '2024-01-01',
    }

    mockSelectSingle.mockResolvedValue({ data: mockProfile, error: null })

    const { result } = renderHook(() => useAuth(), { wrapper })

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })

    // Simulate SIGNED_IN event
    await act(async () => {
      authChangeCallback?.('SIGNED_IN', mockSession)
    })

    await waitFor(() => {
      expect(result.current.user).toEqual(mockUser)
      expect(result.current.session).toEqual(mockSession)
      expect(result.current.profile).toEqual(mockProfile)
    })
  })

  it('clears profile when onAuthStateChange fires SIGNED_OUT', async () => {
    let authChangeCallback: ((event: string, session: unknown) => void) | null = null

    mockOnAuthStateChange.mockImplementation((cb: (event: string, session: unknown) => void) => {
      authChangeCallback = cb
      return { data: { subscription: { unsubscribe: vi.fn() } } }
    })

    // Start with a session
    const mockUser = { id: 'user-789', email: 'existing@example.com' }
    const mockSession = { user: mockUser, access_token: 'token' }
    const mockProfile = {
      id: 'user-789',
      full_name: 'Existing User',
      email: 'existing@example.com',
      role: 'MEMBER' as const,
      elo_rating: 1200,
      created_at: '2024-01-01',
      updated_at: '2024-01-01',
    }

    mockGetSession.mockResolvedValue({ data: { session: mockSession } })
    mockSelectSingle.mockResolvedValue({ data: mockProfile, error: null })

    const { result } = renderHook(() => useAuth(), { wrapper })

    await waitFor(() => {
      expect(result.current.profile).toEqual(mockProfile)
    })

    // Simulate SIGNED_OUT event
    await act(async () => {
      authChangeCallback?.('SIGNED_OUT', null)
    })

    await waitFor(() => {
      expect(result.current.user).toBeNull()
      expect(result.current.session).toBeNull()
      expect(result.current.profile).toBeNull()
    })
  })
})
