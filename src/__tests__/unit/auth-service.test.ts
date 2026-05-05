import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { AuthResponse } from '@supabase/supabase-js'

// Mock the supabase client
const mockSignUp = vi.fn()
const mockSignInWithPassword = vi.fn()
const mockSignOut = vi.fn()
const mockGetSession = vi.fn()
const mockOnAuthStateChange = vi.fn()

vi.mock('../../lib/supabase', () => ({
  supabase: {
    auth: {
      signUp: (params: unknown) => mockSignUp(params),
      signInWithPassword: (params: unknown) => mockSignInWithPassword(params),
      signOut: () => mockSignOut(),
      getSession: () => mockGetSession(),
      onAuthStateChange: (cb: unknown) => mockOnAuthStateChange(cb),
    },
  },
}))

import { signUp, signIn, signOut, getSession, onAuthStateChange } from '../../services/auth'

describe('Auth Service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('signUp', () => {
    it('calls supabase.auth.signUp with email, password, and full_name in metadata', async () => {
      const mockResponse: AuthResponse = {
        data: { user: { id: 'user-1' } as any, session: null },
        error: null,
      }
      mockSignUp.mockResolvedValue(mockResponse)

      const result = await signUp('test@example.com', 'password123', 'Test User')

      expect(mockSignUp).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
        options: {
          data: { full_name: 'Test User' },
        },
      })
      expect(result).toEqual(mockResponse)
    })

    it('returns error response when signup fails (duplicate email)', async () => {
      const mockResponse: AuthResponse = {
        data: { user: null, session: null },
        error: { message: 'User already registered', status: 422 } as any,
      }
      mockSignUp.mockResolvedValue(mockResponse)

      const result = await signUp('existing@example.com', 'password123', 'Existing User')

      expect(result.error).toBeTruthy()
      expect(result.error?.message).toBe('User already registered')
    })
  })

  describe('signIn', () => {
    it('calls supabase.auth.signInWithPassword with email and password', async () => {
      const mockResponse: AuthResponse = {
        data: {
          user: { id: 'user-1', email: 'test@example.com' } as any,
          session: { access_token: 'token' } as any,
        },
        error: null,
      }
      mockSignInWithPassword.mockResolvedValue(mockResponse)

      const result = await signIn('test@example.com', 'password123')

      expect(mockSignInWithPassword).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
      })
      expect(result).toEqual(mockResponse)
    })

    it('returns error response when credentials are invalid', async () => {
      const mockResponse: AuthResponse = {
        data: { user: null, session: null },
        error: { message: 'Invalid login credentials', status: 400 } as any,
      }
      mockSignInWithPassword.mockResolvedValue(mockResponse)

      const result = await signIn('test@example.com', 'wrong-password')

      expect(result.error).toBeTruthy()
      expect(result.error?.message).toBe('Invalid login credentials')
    })
  })

  describe('signOut', () => {
    it('calls supabase.auth.signOut', async () => {
      mockSignOut.mockResolvedValue({ error: null })

      await signOut()

      expect(mockSignOut).toHaveBeenCalled()
    })

    it('throws when signOut returns an error', async () => {
      mockSignOut.mockResolvedValue({
        error: { message: 'Sign out failed' },
      })

      await expect(signOut()).rejects.toThrow('Sign out failed')
    })
  })

  describe('getSession', () => {
    it('returns the current session when one exists', async () => {
      const mockSession = { access_token: 'token', user: { id: 'user-1' } }
      mockGetSession.mockResolvedValue({ data: { session: mockSession }, error: null })

      const session = await getSession()

      expect(session).toEqual(mockSession)
    })

    it('returns null when no session exists', async () => {
      mockGetSession.mockResolvedValue({ data: { session: null }, error: null })

      const session = await getSession()

      expect(session).toBeNull()
    })

    it('throws when getSession returns an error', async () => {
      mockGetSession.mockResolvedValue({
        data: { session: null },
        error: { message: 'Session error' },
      })

      await expect(getSession()).rejects.toThrow('Session error')
    })
  })

  describe('onAuthStateChange', () => {
    it('registers a callback and returns a subscription', () => {
      const mockUnsubscribe = vi.fn()
      mockOnAuthStateChange.mockReturnValue({
        data: { subscription: { unsubscribe: mockUnsubscribe } },
      })

      const callback = vi.fn()
      const subscription = onAuthStateChange(callback)

      expect(mockOnAuthStateChange).toHaveBeenCalledWith(callback)
      expect(subscription).toEqual({ unsubscribe: mockUnsubscribe })
    })
  })
})
