import { supabase } from '../lib/supabase'
import type { Club } from '../lib/database.types'

// ============ Types ============

export interface CreateClubParams {
  name: string
}

export interface ClubWithMemberCount {
  id: string
  name: string
  member_count: number
  created_at: string
}

// ============ Club Service ============

/**
 * Tạo câu lạc bộ mới. Người tạo tự động trở thành ADMIN với status ACTIVE.
 */
export async function createClub(params: CreateClubParams): Promise<Club> {
  // Get current user
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) throw authError ?? new Error('Not authenticated')

  // Insert the club
  const { data: club, error: clubError } = await supabase
    .from('clubs')
    .insert({ name: params.name, created_by: user.id })
    .select()
    .single()

  if (clubError) throw clubError

  // Create ADMIN membership for the creator
  const { error: membershipError } = await supabase
    .from('memberships')
    .insert({
      club_id: club.id,
      user_id: user.id,
      role: 'ADMIN',
      status: 'ACTIVE',
    })

  if (membershipError) throw membershipError

  return club
}

/**
 * Lấy danh sách tất cả câu lạc bộ kèm số thành viên ACTIVE (cho trang khám phá).
 */
export async function discoverClubs(): Promise<ClubWithMemberCount[]> {
  // Fetch all clubs
  const { data: clubs, error: clubsError } = await supabase
    .from('clubs')
    .select('id, name, created_at')
    .order('created_at', { ascending: false })

  if (clubsError) throw clubsError
  if (!clubs || clubs.length === 0) return []

  // Use RPC to get member counts (bypasses RLS so non-members can see counts)
  const { data: counts, error: countsError } = await supabase
    .rpc('get_club_member_counts')

  if (countsError) throw countsError

  // Build a count map: club_id → number of ACTIVE members
  const countMap = new Map<string, number>()
  if (counts) {
    for (const row of counts) {
      countMap.set(row.club_id, row.member_count)
    }
  }

  return clubs.map((club) => ({
    id: club.id,
    name: club.name,
    member_count: countMap.get(club.id) ?? 0,
    created_at: club.created_at,
  }))
}

/**
 * Lấy chi tiết một câu lạc bộ kèm số thành viên ACTIVE.
 */
export async function getClubDetails(clubId: string): Promise<ClubWithMemberCount> {
  // Fetch the club
  const { data: club, error: clubError } = await supabase
    .from('clubs')
    .select('id, name, created_at')
    .eq('id', clubId)
    .single()

  if (clubError) throw clubError

  // Count ACTIVE memberships for this club
  const { count, error: countError } = await supabase
    .from('memberships')
    .select('id', { count: 'exact', head: true })
    .eq('club_id', clubId)
    .eq('status', 'ACTIVE')

  if (countError) throw countError

  return {
    id: club.id,
    name: club.name,
    member_count: count ?? 0,
    created_at: club.created_at,
  }
}

/**
 * Xoá câu lạc bộ (chỉ admin của CLB mới được xoá).
 * Dùng RPC SECURITY DEFINER để bypass RLS và xoá tất cả dữ liệu liên quan.
 */
export async function deleteClub(clubId: string): Promise<void> {
  const { error } = await supabase.rpc('delete_club', { p_club_id: clubId })
  if (error) throw error
}
