import { supabase } from '../lib/supabase'
import type { MatchMode, MatchStatus, TeamEnum } from '../lib/database.types'

// ============ Types ============

export interface SetScore {
  set_number: number
  team_a_score: number
  team_b_score: number
}

export interface RecordMatchParams {
  mode: 'SINGLES' | 'DOUBLES'
  team_a_player_ids: string[]
  team_b_player_ids: string[]
  winner_team: 'TEAM_A' | 'TEAM_B'
  played_at: string
  court?: string | null
  sets?: SetScore[]
}

export interface RecordMatchResult {
  match_id: string
  status: MatchStatus
  elo_changes: { user_id: string; old_elo: number; new_elo: number; change: number }[]
}

export interface ApproveMatchResult {
  match_id: string
  elo_changes: { user_id: string; old_elo: number; new_elo: number; change: number }[]
}

export interface MatchFilters {
  mode?: 'SINGLES' | 'DOUBLES'
  result?: 'win' | 'loss'
  from_date?: string
  to_date?: string
  status?: MatchStatus
}

export interface MatchPlayerWithProfile {
  id: string
  match_id: string
  user_id: string
  team: TeamEnum
  is_winner: boolean
  elo_before: number
  elo_after: number
  elo_change: number
  profiles: {
    full_name: string
    email: string
    elo_rating: number
  }
}

export interface MatchSetRow {
  id: string
  match_id: string
  set_number: number
  team_a_score: number
  team_b_score: number
}

export interface MatchWithPlayers {
  id: string
  played_at: string
  mode: MatchMode
  status: MatchStatus
  court: string | null
  created_by: string | null
  created_at: string
  youtube_url: string | null
  match_players: MatchPlayerWithProfile[]
  match_sets: MatchSetRow[]
}

// ============ Match Service ============

/**
 * Ghi nhận trận đấu bằng cách gọi database function `record_match`.
 * Trận đấu sẽ ở trạng thái PENDING cho đến khi admin duyệt.
 */
export async function recordMatch(params: RecordMatchParams & { clubId: string }): Promise<RecordMatchResult> {
  const { data, error } = await supabase.rpc('record_match', {
    p_club_id: params.clubId,
    p_mode: params.mode,
    p_team_a_ids: params.team_a_player_ids,
    p_team_b_ids: params.team_b_player_ids,
    p_winner_team: params.winner_team,
    p_played_at: params.played_at,
    p_court: params.court ?? null,
    p_sets: params.sets && params.sets.length > 0 ? params.sets : null,
  })

  if (error) throw error

  const result = typeof data === 'string' ? JSON.parse(data) : data

  return {
    match_id: result.match_id,
    status: result.status ?? 'PENDING',
    elo_changes: result.elo_changes ?? [],
  }
}

/**
 * Admin duyệt trận đấu — tính và cập nhật ELO.
 */
export async function approveMatch(matchId: string): Promise<ApproveMatchResult> {
  const { data, error } = await supabase.rpc('approve_match', {
    p_match_id: matchId,
  })

  if (error) throw error

  const result = typeof data === 'string' ? JSON.parse(data) : data

  return {
    match_id: result.match_id,
    elo_changes: result.elo_changes ?? [],
  }
}

/**
 * Admin từ chối trận đấu.
 */
export async function rejectMatch(matchId: string): Promise<{ match_id: string; status: string }> {
  const { data, error } = await supabase.rpc('reject_match', {
    p_match_id: matchId,
  })

  if (error) throw error

  const result = typeof data === 'string' ? JSON.parse(data) : data
  return result
}

/**
 * Lấy danh sách trận đấu chờ duyệt (cho admin).
 */
export async function getPendingMatches(clubId: string): Promise<MatchWithPlayers[]> {
  const { data: matches, error } = await supabase
    .from('matches')
    .select(
      `id, played_at, mode, status, court, created_by, created_at, youtube_url,
       match_players (
         id, match_id, user_id, team, is_winner,
         elo_before, elo_after, elo_change,
         profiles!match_players_user_id_fkey ( full_name, email, elo_rating )
       ),
       match_sets (
         id, match_id, set_number, team_a_score, team_b_score
       )`
    )
    .eq('club_id', clubId)
    .eq('status', 'PENDING')
    .order('created_at', { ascending: false })

  if (error) throw error
  if (!matches) return []

  return matches.map(mapMatchRow)
}

/**
 * Lấy lịch sử trận đấu của một user, hỗ trợ filter theo mode, result, date range.
 * Trả về matches kèm tất cả match_players và profile info.
 */
export async function getMatchHistory(
  userId: string,
  clubId: string,
  filters?: MatchFilters
): Promise<MatchWithPlayers[]> {
  // 1. Query match_players for this user to get their match IDs
  const userMatchesQuery = supabase
    .from('match_players')
    .select('match_id, is_winner')
    .eq('user_id', userId)

  const { data: userMatchPlayers, error: umpError } = await userMatchesQuery

  if (umpError) throw umpError
  if (!userMatchPlayers || userMatchPlayers.length === 0) return []

  // Build a map of match_id → is_winner for this user (used for result filtering)
  const userMatchMap = new Map<string, boolean>()
  for (const mp of userMatchPlayers) {
    userMatchMap.set(mp.match_id, mp.is_winner)
  }

  let matchIds = Array.from(userMatchMap.keys())

  // Apply result filter (win/loss) based on user's is_winner status
  if (filters?.result) {
    const isWinFilter = filters.result === 'win'
    matchIds = matchIds.filter((id) => userMatchMap.get(id) === isWinFilter)
  }

  if (matchIds.length === 0) return []

  // 2. Query matches with all their match_players + profile info + sets
  let matchesQuery = supabase
    .from('matches')
    .select(
      `id, played_at, mode, status, court, created_by, created_at, youtube_url,
       match_players (
         id, match_id, user_id, team, is_winner,
         elo_before, elo_after, elo_change,
         profiles!match_players_user_id_fkey ( full_name, email, elo_rating )
       ),
       match_sets (
         id, match_id, set_number, team_a_score, team_b_score
       )`
    )
    .eq('club_id', clubId)
    .in('id', matchIds)
    .order('played_at', { ascending: false })

  // Apply mode filter
  if (filters?.mode) {
    matchesQuery = matchesQuery.eq('mode', filters.mode)
  }

  // Apply status filter
  if (filters?.status) {
    matchesQuery = matchesQuery.eq('status', filters.status)
  }

  // Apply date range filters
  if (filters?.from_date) {
    matchesQuery = matchesQuery.gte('played_at', filters.from_date)
  }
  if (filters?.to_date) {
    matchesQuery = matchesQuery.lte('played_at', filters.to_date)
  }

  const { data: matches, error: matchesError } = await matchesQuery

  if (matchesError) throw matchesError
  if (!matches) return []

  return matches.map(mapMatchRow)
}

/**
 * Lấy tất cả trận đấu của CLB, hỗ trợ filter theo mode và date range.
 * Trả về matches kèm tất cả match_players và profile info.
 */
export async function getAllClubMatches(clubId: string, filters?: MatchFilters): Promise<MatchWithPlayers[]> {
  let matchesQuery = supabase
    .from('matches')
    .select(
      `id, played_at, mode, status, court, created_by, created_at, youtube_url,
       match_players (
         id, match_id, user_id, team, is_winner,
         elo_before, elo_after, elo_change,
         profiles!match_players_user_id_fkey ( full_name, email, elo_rating )
       ),
       match_sets (
         id, match_id, set_number, team_a_score, team_b_score
       )`
    )
    .eq('club_id', clubId)
    .order('played_at', { ascending: false })

  if (filters?.mode) {
    matchesQuery = matchesQuery.eq('mode', filters.mode)
  }
  if (filters?.status) {
    matchesQuery = matchesQuery.eq('status', filters.status)
  }
  if (filters?.from_date) {
    matchesQuery = matchesQuery.gte('played_at', filters.from_date)
  }
  if (filters?.to_date) {
    matchesQuery = matchesQuery.lte('played_at', filters.to_date)
  }

  const { data: matches, error } = await matchesQuery

  if (error) throw error
  if (!matches) return []

  return matches.map(mapMatchRow)
}

/**
 * Lấy các trận đấu gần nhất của CLB cho dashboard.
 * Chỉ lấy trận đã được duyệt.
 */
export async function getRecentClubMatches(clubId: string, limit: number): Promise<MatchWithPlayers[]> {
  const { data: matches, error } = await supabase
    .from('matches')
    .select(
      `id, played_at, mode, status, court, created_by, created_at, youtube_url,
       match_players (
         id, match_id, user_id, team, is_winner,
         elo_before, elo_after, elo_change,
         profiles!match_players_user_id_fkey ( full_name, email, elo_rating )
       ),
       match_sets (
         id, match_id, set_number, team_a_score, team_b_score
       )`
    )
    .eq('club_id', clubId)
    .eq('status', 'APPROVED')
    .order('played_at', { ascending: false })
    .limit(limit)

  if (error) throw error
  if (!matches) return []

  return matches.map(mapMatchRow)
}

/**
 * Update the youtube_url for a match. Admin-only (enforced by RLS).
 * Pass null to clear the URL.
 */
export async function updateMatchYoutubeUrl(
  matchId: string,
  youtubeUrl: string | null
): Promise<void> {
  const { error } = await supabase
    .from('matches')
    .update({ youtube_url: youtubeUrl })
    .eq('id', matchId)

  if (error) throw error
}

// ============ Helpers ============

/**
 * Map a raw Supabase match row (with nested match_players + profiles + sets) to MatchWithPlayers.
 */
function mapMatchRow(row: Record<string, unknown>): MatchWithPlayers {
  const matchPlayers = (row.match_players as Record<string, unknown>[]) ?? []
  const matchSets = (row.match_sets as Record<string, unknown>[]) ?? []

  return {
    id: row.id as string,
    played_at: row.played_at as string,
    mode: row.mode as MatchMode,
    status: (row.status as MatchStatus) ?? 'APPROVED',
    court: (row.court as string) ?? null,
    created_by: (row.created_by as string) ?? null,
    created_at: row.created_at as string,
    youtube_url: (row.youtube_url as string) ?? null,
    match_players: matchPlayers.map((mp) => {
      const profile = mp.profiles as Record<string, unknown> | null
      return {
        id: mp.id as string,
        match_id: mp.match_id as string,
        user_id: mp.user_id as string,
        team: mp.team as TeamEnum,
        is_winner: mp.is_winner as boolean,
        elo_before: mp.elo_before as number,
        elo_after: mp.elo_after as number,
        elo_change: mp.elo_change as number,
        profiles: {
          full_name: (profile?.full_name as string) ?? '',
          email: (profile?.email as string) ?? '',
          elo_rating: (profile?.elo_rating as number) ?? 0,
        },
      }
    }),
    match_sets: matchSets
      .map((ms) => ({
        id: ms.id as string,
        match_id: ms.match_id as string,
        set_number: ms.set_number as number,
        team_a_score: ms.team_a_score as number,
        team_b_score: ms.team_b_score as number,
      }))
      .sort((a, b) => a.set_number - b.set_number),
  }
}
