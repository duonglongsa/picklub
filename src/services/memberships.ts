import { supabase } from '../lib/supabase'
import type { Club, Membership, MembershipRole } from '../lib/database.types'

// ============ Types ============

export interface MemberWithProfile {
  membership_id: string
  user_id: string
  full_name: string
  email: string
  role: 'MEMBER' | 'ADMIN'
  status: 'ACTIVE' | 'PENDING' | 'INVITED'
  elo_rating: number
  joined_at: string
}

export interface ClubWithMembership {
  club: Club
  membership: Membership
}

// ============ Membership Service ============

/**
 * Lấy danh sách câu lạc bộ mà user có membership ACTIVE (cho ClubContext).
 */
export async function getUserMemberships(userId: string): Promise<ClubWithMembership[]> {
  const { data, error } = await supabase
    .from('memberships')
    .select('*, clubs(*)')
    .eq('user_id', userId)
    .eq('status', 'ACTIVE')

  if (error) throw error
  if (!data) return []

  return data.map((row) => ({
    club: row.clubs as unknown as Club,
    membership: {
      id: row.id,
      club_id: row.club_id,
      user_id: row.user_id,
      role: row.role,
      status: row.status,
      elo_rating: row.elo_rating,
      joined_at: row.joined_at,
    },
  }))
}

/**
 * Gửi yêu cầu gia nhập câu lạc bộ. Tạo membership với status PENDING, role MEMBER.
 */
export async function requestJoin(clubId: string): Promise<Membership> {
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) throw authError ?? new Error('Not authenticated')

  const { data, error } = await supabase
    .from('memberships')
    .insert({
      club_id: clubId,
      user_id: user.id,
      role: 'MEMBER',
      status: 'PENDING',
    })
    .select()
    .single()

  if (error) throw error
  return data
}

/**
 * Chấp nhận lời mời — cập nhật status từ INVITED → ACTIVE.
 */
export async function acceptInvitation(membershipId: string): Promise<Membership> {
  const { data, error } = await supabase
    .from('memberships')
    .update({ status: 'ACTIVE' })
    .eq('id', membershipId)
    .eq('status', 'INVITED')
    .select()
    .single()

  if (error) throw error
  return data
}

/**
 * Từ chối lời mời — xóa membership INVITED.
 */
export async function declineInvitation(membershipId: string): Promise<void> {
  const { error } = await supabase
    .from('memberships')
    .delete()
    .eq('id', membershipId)
    .eq('status', 'INVITED')

  if (error) throw error
}

/**
 * Rời câu lạc bộ — xóa membership của chính mình (kiểm tra last-admin trước).
 */
export async function leaveClub(clubId: string): Promise<void> {
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) throw authError ?? new Error('Not authenticated')

  // Check if user is the last admin
  const { data: membership, error: membershipError } = await supabase
    .from('memberships')
    .select('id, role')
    .eq('club_id', clubId)
    .eq('user_id', user.id)
    .eq('status', 'ACTIVE')
    .single()

  if (membershipError) throw membershipError

  if (membership.role === 'ADMIN') {
    const { count, error: countError } = await supabase
      .from('memberships')
      .select('id', { count: 'exact', head: true })
      .eq('club_id', clubId)
      .eq('role', 'ADMIN')
      .eq('status', 'ACTIVE')

    if (countError) throw countError
    if ((count ?? 0) <= 1) {
      throw new Error('at least one admin')
    }
  }

  const { error } = await supabase
    .from('memberships')
    .delete()
    .eq('id', membership.id)

  if (error) throw error
}

/**
 * Lấy danh sách tất cả thành viên của câu lạc bộ kèm thông tin profile (admin).
 */
export async function getClubMembers(clubId: string): Promise<MemberWithProfile[]> {
  const { data, error } = await supabase
    .from('memberships')
    .select('id, user_id, role, status, elo_rating, joined_at, profiles(full_name, email)')
    .eq('club_id', clubId)
    .eq('status', 'ACTIVE')

  if (error) throw error
  if (!data) return []

  return data.map((row) => {
    const profile = row.profiles as unknown as { full_name: string; email: string }
    return {
      membership_id: row.id,
      user_id: row.user_id,
      full_name: profile?.full_name ?? '',
      email: profile?.email ?? '',
      role: row.role,
      status: row.status,
      elo_rating: row.elo_rating,
      joined_at: row.joined_at,
    }
  })
}

/**
 * Lấy danh sách yêu cầu gia nhập đang chờ duyệt (admin).
 */
export async function getPendingRequests(clubId: string): Promise<MemberWithProfile[]> {
  const { data, error } = await supabase
    .from('memberships')
    .select('id, user_id, role, status, elo_rating, joined_at, profiles(full_name, email)')
    .eq('club_id', clubId)
    .eq('status', 'PENDING')

  if (error) throw error
  if (!data) return []

  return data.map((row) => {
    const profile = row.profiles as unknown as { full_name: string; email: string }
    return {
      membership_id: row.id,
      user_id: row.user_id,
      full_name: profile?.full_name ?? '',
      email: profile?.email ?? '',
      role: row.role,
      status: row.status,
      elo_rating: row.elo_rating,
      joined_at: row.joined_at,
    }
  })
}

/**
 * Duyệt yêu cầu gia nhập — cập nhật status từ PENDING → ACTIVE.
 */
export async function approveRequest(membershipId: string): Promise<Membership> {
  const { data, error } = await supabase
    .from('memberships')
    .update({ status: 'ACTIVE' })
    .eq('id', membershipId)
    .eq('status', 'PENDING')
    .select()
    .single()

  if (error) throw error
  return data
}

/**
 * Từ chối yêu cầu gia nhập — xóa membership PENDING.
 */
export async function rejectRequest(membershipId: string): Promise<void> {
  const { error } = await supabase
    .from('memberships')
    .delete()
    .eq('id', membershipId)
    .eq('status', 'PENDING')

  if (error) throw error
}

/**
 * Mời thành viên bằng email — tìm user theo email, tạo membership INVITED.
 */
export async function inviteMember(clubId: string, email: string): Promise<Membership> {
  // Look up user by email in profiles
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id')
    .eq('email', email)
    .single()

  if (profileError || !profile) {
    throw new Error('user not found')
  }

  // Create INVITED membership
  const { data, error } = await supabase
    .from('memberships')
    .insert({
      club_id: clubId,
      user_id: profile.id,
      role: 'MEMBER',
      status: 'INVITED',
    })
    .select()
    .single()

  if (error) throw error
  return data
}

/**
 * Xóa thành viên khỏi câu lạc bộ (admin, kiểm tra last-admin).
 */
export async function removeMember(membershipId: string): Promise<void> {
  // Get the membership to check role and club
  const { data: membership, error: membershipError } = await supabase
    .from('memberships')
    .select('id, club_id, role, status')
    .eq('id', membershipId)
    .single()

  if (membershipError) throw membershipError

  // If removing an admin, check last-admin constraint
  if (membership.role === 'ADMIN' && membership.status === 'ACTIVE') {
    const { count, error: countError } = await supabase
      .from('memberships')
      .select('id', { count: 'exact', head: true })
      .eq('club_id', membership.club_id)
      .eq('role', 'ADMIN')
      .eq('status', 'ACTIVE')

    if (countError) throw countError
    if ((count ?? 0) <= 1) {
      throw new Error('at least one admin')
    }
  }

  const { error } = await supabase
    .from('memberships')
    .delete()
    .eq('id', membershipId)

  if (error) throw error
}

/**
 * Thay đổi vai trò thành viên (admin, kiểm tra last-admin nếu hạ cấp).
 */
export async function changeMemberRole(
  membershipId: string,
  newRole: MembershipRole
): Promise<Membership> {
  // Get current membership to check if demoting last admin
  const { data: membership, error: membershipError } = await supabase
    .from('memberships')
    .select('id, club_id, role, status')
    .eq('id', membershipId)
    .single()

  if (membershipError) throw membershipError

  // If demoting from ADMIN to MEMBER, check last-admin constraint
  if (membership.role === 'ADMIN' && newRole === 'MEMBER' && membership.status === 'ACTIVE') {
    const { count, error: countError } = await supabase
      .from('memberships')
      .select('id', { count: 'exact', head: true })
      .eq('club_id', membership.club_id)
      .eq('role', 'ADMIN')
      .eq('status', 'ACTIVE')

    if (countError) throw countError
    if ((count ?? 0) <= 1) {
      throw new Error('at least one admin')
    }
  }

  const { data, error } = await supabase
    .from('memberships')
    .update({ role: newRole })
    .eq('id', membershipId)
    .select()
    .single()

  if (error) throw error
  return data
}
