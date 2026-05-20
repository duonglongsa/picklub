import { supabase } from '../lib/supabase'
import type { MemberWithProfile } from './memberships'

// ============ Types ============

export interface LeaderboardEntry {
  rank: number
  user_id: string
  full_name: string
  elo_rating: number
  total_matches: number
  wins: number
  losses: number
  win_rate: number
  current_streak: string
}

export interface RecentMatch {
  match_id: string
  played_at: string
  mode: string
  team: string
  is_winner: boolean
  elo_before: number
  elo_after: number
  elo_change: number
}

export interface PartnerStat {
  user_id: string
  full_name: string
  together: number
  wins: number
  win_rate: number
}

export interface NemesisStat {
  user_id: string
  full_name: string
  faced: number
  losses: number
  loss_rate: number
}

export interface UserProfileWithStats {
  id: string
  full_name: string
  email: string
  role: string
  elo_rating: number
  created_at: string
  updated_at: string
  total_matches: number
  wins: number
  losses: number
  win_rate: number
  recent_matches: RecentMatch[]
  favorite_court: string | null
  favorite_mode: string | null
  golden_partners: PartnerStat[]
  nemeses: NemesisStat[]
}

// ============ Leaderboard Service ============

/**
 * Lấy bảng xếp hạng: ACTIVE members trong club, ordered by memberships.elo_rating DESC,
 * kèm match stats (total, wins, losses, win_rate, streak).
 */
export async function getLeaderboard(clubId: string): Promise<LeaderboardEntry[]> {
  // 1. Query ACTIVE memberships for this club, join with profiles for name
  const { data: members, error: membersError } = await supabase
    .from('memberships')
    .select('user_id, elo_rating, profiles(full_name)')
    .eq('club_id', clubId)
    .eq('status', 'ACTIVE')
    .order('elo_rating', { ascending: false })

  if (membersError) throw membersError
  if (!members || members.length === 0) return []

  // 2. Query match_players for matches in this club to compute stats per user
  const { data: matchPlayers, error: mpError } = await supabase
    .from('match_players')
    .select('user_id, is_winner, match_id, matches!inner(club_id)')
    .eq('matches.club_id', clubId)

  if (mpError) throw mpError

  // Build a map of user_id → { total, wins }
  const statsMap = new Map<string, { total: number; wins: number }>()
  if (matchPlayers) {
    for (const mp of matchPlayers) {
      const entry = statsMap.get(mp.user_id) ?? { total: 0, wins: 0 }
      entry.total += 1
      if (mp.is_winner) entry.wins += 1
      statsMap.set(mp.user_id, entry)
    }
  }

  // 3. Query match_players with match played_at for streak calculation (club-scoped)
  const { data: matchPlayersWithDate, error: mpDateError } = await supabase
    .from('match_players')
    .select('user_id, is_winner, match_id, matches!inner(played_at, club_id)')
    .eq('matches.club_id', clubId)

  if (mpDateError) throw mpDateError

  // Build streak map: for each user, sort matches by played_at DESC and compute current streak
  const streakMap = new Map<string, string>()
  if (matchPlayersWithDate) {
    // Group by user_id
    const userMatches = new Map<string, { is_winner: boolean; played_at: string }[]>()
    for (const mp of matchPlayersWithDate) {
      const matchData = mp.matches as unknown as { played_at: string; club_id: string }
      const list = userMatches.get(mp.user_id) ?? []
      list.push({ is_winner: mp.is_winner, played_at: matchData.played_at })
      userMatches.set(mp.user_id, list)
    }

    for (const [userId, matches] of userMatches) {
      // Sort by played_at DESC (most recent first)
      matches.sort((a, b) => new Date(b.played_at).getTime() - new Date(a.played_at).getTime())
      streakMap.set(userId, calculateStreak(matches))
    }
  }

  // 4. Build leaderboard entries with sequential ranks
  return members.map((member, index) => {
    const profile = member.profiles as unknown as { full_name: string }
    const stats = statsMap.get(member.user_id) ?? { total: 0, wins: 0 }
    const losses = stats.total - stats.wins
    const winRate = stats.total > 0 ? (stats.wins / stats.total) * 100 : 0

    return {
      rank: index + 1,
      user_id: member.user_id,
      full_name: profile?.full_name ?? '',
      elo_rating: member.elo_rating,
      total_matches: stats.total,
      wins: stats.wins,
      losses,
      win_rate: Math.round(winRate * 10) / 10,
      current_streak: streakMap.get(member.user_id) ?? '',
    }
  })
}

/**
 * Lấy profile + match stats của một user cụ thể trong club, bao gồm partner/nemesis analysis.
 * ELO lấy từ memberships (club-scoped).
 */
export async function getUserProfile(userId: string, clubId: string): Promise<UserProfileWithStats> {
  // 1. Profile + membership (for club ELO) + user matches in this club, in parallel
  const [
    { data: profile, error: profileError },
    { data: membership, error: membershipError },
    { data: userMatchRows, error: umError },
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).single(),
    supabase
      .from('memberships')
      .select('elo_rating, role')
      .eq('club_id', clubId)
      .eq('user_id', userId)
      .eq('status', 'ACTIVE')
      .single(),
    supabase
      .from('match_players')
      .select(
        'match_id, team, is_winner, elo_before, elo_after, elo_change, matches!inner(played_at, mode, court, club_id)',
      )
      .eq('user_id', userId)
      .eq('matches.club_id', clubId)
      .order('matches(played_at)', { ascending: false }),
  ])

  if (profileError) throw profileError
  if (membershipError) throw membershipError
  if (umError) throw umError

  // Use club-scoped ELO from memberships
  const clubElo = membership?.elo_rating ?? 1200
  const clubRole = membership?.role ?? 'MEMBER'

  const matchRows = userMatchRows ?? []

  // Basic stats
  const total = matchRows.length
  const wins = matchRows.filter((m) => m.is_winner).length
  const losses = total - wins
  const winRate = total > 0 ? Math.round((wins / total) * 100 * 10) / 10 : 0

  // Recent matches (last 10, already sorted desc)
  const recentMatches: RecentMatch[] = matchRows.slice(0, 10).map((mp) => {
    const match = mp.matches as unknown as { played_at: string; mode: string; court: string | null; club_id: string }
    return {
      match_id: mp.match_id,
      played_at: match.played_at,
      mode: match.mode,
      team: mp.team,
      is_winner: mp.is_winner,
      elo_before: mp.elo_before,
      elo_after: mp.elo_after,
      elo_change: mp.elo_change,
    }
  })

  // Favorite court
  const courtCounts = new Map<string, number>()
  for (const mp of matchRows) {
    const court = (mp.matches as unknown as { court: string | null }).court
    if (court) courtCounts.set(court, (courtCounts.get(court) ?? 0) + 1)
  }
  let favoriteCourt: string | null = null
  let maxCourtCount = 0
  for (const [court, count] of courtCounts) {
    if (count > maxCourtCount) {
      maxCourtCount = count
      favoriteCourt = court
    }
  }

  // Favorite mode
  let singlesCount = 0
  let doublesCount = 0
  for (const mp of matchRows) {
    const mode = (mp.matches as unknown as { mode: string }).mode
    if (mode === 'SINGLES') singlesCount++
    else doublesCount++
  }
  const favoriteMode = total === 0 ? null : singlesCount >= doublesCount ? 'Đơn' : 'Đôi'

  if (matchRows.length === 0) {
    return {
      id: profile.id,
      full_name: profile.full_name,
      email: profile.email,
      role: clubRole,
      elo_rating: clubElo,
      created_at: profile.created_at,
      updated_at: profile.updated_at,
      total_matches: 0,
      wins: 0,
      losses: 0,
      win_rate: 0,
      recent_matches: [],
      favorite_court: null,
      favorite_mode: null,
      golden_partners: [],
      nemeses: [],
    }
  }

  // 2. Fetch all other players in the same matches for partner/nemesis analysis
  const matchIds = matchRows.map((m) => m.match_id)
  const { data: otherPlayers, error: opError } = await supabase
    .from('match_players')
    .select('match_id, user_id, team, is_winner')
    .in('match_id', matchIds)
    .neq('user_id', userId)

  if (opError) throw opError

  // user match lookup: match_id → { team, is_winner }
  const userMatchMap = new Map<string, { team: string; is_winner: boolean }>(
    matchRows.map((m) => [m.match_id, { team: m.team, is_winner: m.is_winner }]),
  )

  const partnerStatsMap = new Map<string, { together: number; wins: number }>()
  const nemesisStatsMap = new Map<string, { faced: number; losses: number }>()

  for (const other of otherPlayers ?? []) {
    const userMatch = userMatchMap.get(other.match_id)
    if (!userMatch) continue

    if (other.team === userMatch.team) {
      const s = partnerStatsMap.get(other.user_id) ?? { together: 0, wins: 0 }
      s.together++
      if (userMatch.is_winner) s.wins++
      partnerStatsMap.set(other.user_id, s)
    } else {
      const s = nemesisStatsMap.get(other.user_id) ?? { faced: 0, losses: 0 }
      s.faced++
      if (!userMatch.is_winner) s.losses++
      nemesisStatsMap.set(other.user_id, s)
    }
  }

  // 3. Fetch names for all partner/nemesis user IDs
  const allUserIds = [
    ...new Set([
      ...Array.from(partnerStatsMap.keys()),
      ...Array.from(nemesisStatsMap.keys()),
    ]),
  ]

  let profilesData: { id: string; full_name: string }[] = []
  if (allUserIds.length > 0) {
    const { data: profiles, error: profilesError } = await supabase
      .from('profiles')
      .select('id, full_name')
      .in('id', allUserIds)
    if (profilesError) throw profilesError
    profilesData = profiles ?? []
  }

  const nameMap = new Map(profilesData.map((p) => [p.id, p.full_name]))

  const goldenPartners: PartnerStat[] = Array.from(partnerStatsMap.entries())
    .filter(([, s]) => s.together >= 2)
    .map(([id, s]) => ({
      user_id: id,
      full_name: nameMap.get(id) ?? 'Ẩn danh',
      together: s.together,
      wins: s.wins,
      win_rate: Math.round((s.wins / s.together) * 100),
    }))
    .sort((a, b) => b.win_rate - a.win_rate || b.together - a.together)
    .slice(0, 3)

  const nemeses: NemesisStat[] = Array.from(nemesisStatsMap.entries())
    .filter(([, s]) => s.faced >= 2)
    .map(([id, s]) => ({
      user_id: id,
      full_name: nameMap.get(id) ?? 'Ẩn danh',
      faced: s.faced,
      losses: s.losses,
      loss_rate: Math.round((s.losses / s.faced) * 100),
    }))
    .sort((a, b) => b.losses - a.losses || b.loss_rate - a.loss_rate)
    .slice(0, 3)

  return {
    id: profile.id,
    full_name: profile.full_name,
    email: profile.email,
    role: clubRole,
    elo_rating: clubElo,
    created_at: profile.created_at,
    updated_at: profile.updated_at,
    total_matches: total,
    wins,
    losses,
    win_rate: winRate,
    recent_matches: recentMatches,
    favorite_court: favoriteCourt,
    favorite_mode: favoriteMode,
    golden_partners: goldenPartners,
    nemeses,
  }
}

/**
 * Lấy danh sách thành viên ACTIVE của club, sắp xếp theo tên.
 */
export async function getMembers(clubId: string): Promise<MemberWithProfile[]> {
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
 * Lấy lịch sử ELO gần nhất của tất cả thành viên trong club (tối đa N trận gần nhất mỗi người).
 * Trả về map: user_id → mảng { elo_after, played_at } sắp xếp theo thời gian tăng dần.
 * Chỉ lấy match_players từ matches có club_id khớp.
 */
export async function getEloHistory(
  clubId: string,
  limit: number = 10
): Promise<Map<string, { elo_after: number; played_at: string }[]>> {
  const { data, error } = await supabase
    .from('match_players')
    .select('user_id, elo_after, matches!inner(played_at, club_id)')
    .eq('matches.club_id', clubId)

  if (error) throw error

  // Group by user_id
  const userHistory = new Map<string, { elo_after: number; played_at: string }[]>()
  if (data) {
    for (const row of data) {
      const matchData = row.matches as unknown as { played_at: string; club_id: string }
      const list = userHistory.get(row.user_id) ?? []
      list.push({ elo_after: row.elo_after, played_at: matchData.played_at })
      userHistory.set(row.user_id, list)
    }
  }

  // Sort each user's history by played_at ASC and keep only the last N entries
  for (const [userId, history] of userHistory) {
    history.sort((a, b) => new Date(a.played_at).getTime() - new Date(b.played_at).getTime())
    if (history.length > limit) {
      userHistory.set(userId, history.slice(-limit))
    }
  }

  return userHistory
}

// ============ Helpers ============

/**
 * Tính current streak từ danh sách matches đã sort theo played_at DESC.
 * Trả về "W3" nếu 3 trận thắng liên tiếp gần nhất, "L2" nếu 2 thua liên tiếp, "" nếu chưa có trận.
 */
export function calculateStreak(
  matches: { is_winner: boolean; played_at: string }[]
): string {
  if (matches.length === 0) return ''

  const firstResult = matches[0].is_winner
  let count = 0

  for (const match of matches) {
    if (match.is_winner === firstResult) {
      count++
    } else {
      break
    }
  }

  return firstResult ? `W${count}` : `L${count}`
}
