import type { AuthResponse, AuthChangeEvent, Session, Subscription } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

/**
 * Auth service layer — wraps Supabase Auth calls for use
 * independently of the React AuthContext.
 */

/** Đăng ký tài khoản mới với full_name trong user metadata */
export async function signUp(
  email: string,
  password: string,
  fullName: string
): Promise<AuthResponse> {
  return supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: `${window.location.origin}/`,
    },
  })
}

/** Đăng nhập bằng email và password */
export async function signIn(
  email: string,
  password: string
): Promise<AuthResponse> {
  return supabase.auth.signInWithPassword({ email, password })
}

/** Đăng xuất */
export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

/** Lấy session hiện tại */
export async function getSession(): Promise<Session | null> {
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  return data.session
}

/** Lắng nghe thay đổi auth state */
export function onAuthStateChange(
  callback: (event: AuthChangeEvent, session: Session | null) => void
): Subscription {
  const { data } = supabase.auth.onAuthStateChange(callback)
  return data.subscription
}
