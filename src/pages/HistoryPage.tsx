import React, { useState, useEffect, useMemo } from 'react'
import { PageHeader } from '../components/PageHeader'
import { ScoreSets } from '../components/ScoreSets'
import { PlayerChip } from '../components/PlayerChip'
import { Icon } from '../components/Icon'
import { NoClubPrompt } from '../components/NoClubPrompt'
import { YouTubeEmbed } from '../components/YouTubeEmbed'
import { YouTubeUrlForm } from '../components/YouTubeUrlForm'
import { useAuth } from '../contexts/AuthContext'
import { useClub } from '../contexts/ClubContext'
import { getAllClubMatches, updateMatchYoutubeUrl } from '../services/matches'
import { fmtDate } from '../utils/formatters'
import type { MatchWithPlayers } from '../services/matches'

// ============ Helpers ============

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .slice(-2)
    .join('')
    .toUpperCase()
}

type FilterValue = 'all' | 'mine' | 'singles' | 'doubles'

// ============ HistoryPage ============

export default function HistoryPage() {
  const { user } = useAuth()
  const { activeClub, isAdmin } = useClub()

  const [matches, setMatches] = useState<MatchWithPlayers[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<FilterValue>('all')
  const [playerFilter, setPlayerFilter] = useState('')
  const [dateFilter, setDateFilter] = useState('')
  const [expandedVideoMatchId, setExpandedVideoMatchId] = useState<string | null>(null)
  const [editingYoutubeMatchId, setEditingYoutubeMatchId] = useState<string | null>(null)

  useEffect(() => {
    if (!activeClub) return

    let cancelled = false

    async function load() {
      try {
        setLoading(true)
        setError(null)
        const data = await getAllClubMatches(activeClub!.club.id)
        if (!cancelled) {
          setMatches(data)
        }
      } catch {
        if (!cancelled) {
          setError('Không thể tải lịch sử trận đấu. Vui lòng thử lại.')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [activeClub?.club.id])

  // Apply filters
  const filtered = useMemo(() => {
    return matches.filter((match) => {
      // "Trận của tôi" filter
      if (filter === 'mine') {
        const isMyMatch = match.match_players.some((mp) => mp.user_id === user?.id)
        if (!isMyMatch) return false
      }

      // Mode filters
      if (filter === 'singles' && match.mode !== 'SINGLES') return false
      if (filter === 'doubles' && match.mode !== 'DOUBLES') return false

      // Player name search
      if (playerFilter) {
        const matched = match.match_players.some((mp) =>
          mp.profiles.full_name.toLowerCase().includes(playerFilter.toLowerCase())
        )
        if (!matched) return false
      }

      // Date filter
      if (dateFilter) {
        const matchMonth = match.played_at.substring(0, 7) // YYYY-MM
        if (matchMonth !== dateFilter) return false
      }

      return true
    })
  }, [matches, filter, playerFilter, dateFilter, user])

  // Summary stats
  const totalClubMatches = matches.length
  const myMatches = matches.filter((m) =>
    m.match_players.some((mp) => mp.user_id === user?.id)
  )
  const myWins = myMatches.filter((m) =>
    m.match_players.some((mp) => mp.user_id === user?.id && mp.is_winner)
  ).length
  const myLosses = myMatches.length - myWins

  const filterButtons: { value: FilterValue; label: string }[] = [
    { value: 'all', label: 'Tất cả' },
    { value: 'mine', label: 'Trận của tôi' },
    { value: 'singles', label: 'Đơn' },
    { value: 'doubles', label: 'Đôi' },
  ]

  async function handleYoutubeSave(matchId: string, url: string | null) {
    await updateMatchYoutubeUrl(matchId, url)
    // Optimistically update local state
    setMatches((prev) =>
      prev.map((m) => (m.id === matchId ? { ...m, youtube_url: url } : m))
    )
    setEditingYoutubeMatchId(null)
  }

  if (!activeClub) {
    return (
      <>
        <PageHeader title="Lịch sử đấu" />
        <div className="page-body">
          <NoClubPrompt />
        </div>
      </>
    )
  }

  if (loading) {
    return (
      <>
        <PageHeader title="Lịch sử đấu" sub="Đang tải..." />
        <div className="page-body" style={{ textAlign: 'center', padding: '60px 28px' }}>
          <p style={{ color: 'var(--text-muted)' }}>Đang tải dữ liệu...</p>
        </div>
      </>
    )
  }

  if (error) {
    return (
      <>
        <PageHeader title="Lịch sử đấu" sub="Lỗi" />
        <div className="page-body" style={{ textAlign: 'center', padding: '60px 28px' }}>
          <p style={{ color: 'var(--loss)' }}>{error}</p>
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Lịch sử đấu"
        sub={`${totalClubMatches} trận CLB · Bạn: ${myMatches.length} trận (${myWins}T - ${myLosses}B)`}
      />
      <div className="page-body">
        {/* Filter controls + Match table card */}
        <div className="card" style={{ padding: 0 }}>
          {/* Filter bar */}
          <div
            style={{
              padding: 14,
              display: 'flex',
              flexWrap: 'wrap',
              gap: 10,
              alignItems: 'center',
              borderBottom: '1px solid var(--border)',
            }}
          >
            <div className="seg">
              {filterButtons.map((fb) => (
                <button
                  key={fb.value}
                  className={filter === fb.value ? 'active' : ''}
                  onClick={() => setFilter(fb.value)}
                >
                  {fb.label}
                </button>
              ))}
            </div>
            <div style={{ flex: 1, minWidth: 200, position: 'relative' }}>
              <span
                style={{
                  position: 'absolute',
                  left: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-faint)',
                }}
              >
                <Icon name="search" size={16} />
              </span>
              <input
                className="input"
                placeholder="Tìm theo tên người chơi..."
                value={playerFilter}
                onChange={(e) => setPlayerFilter(e.target.value)}
                style={{ paddingLeft: 34 }}
              />
            </div>
            <input
              className="input"
              type="month"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              style={{ width: 'auto', minWidth: 140 }}
              title="Lọc theo tháng"
            />
          </div>

          {/* Match table */}
          <div style={{ overflowX: 'auto' }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>Ngày</th>
                  <th>Loại</th>
                  <th>Đội A</th>
                  <th>Tỉ số</th>
                  <th>Đội B</th>
                  <th style={{ textAlign: 'center' }}>Trạng thái</th>
                  <th style={{ textAlign: 'center' }}>Video</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      style={{
                        textAlign: 'center',
                        padding: '32px 12px',
                        color: 'var(--text-faint)',
                      }}
                    >
                      {totalClubMatches === 0
                        ? 'Chưa có trận đấu nào'
                        : 'Không tìm thấy trận đấu phù hợp'}
                    </td>
                  </tr>
                ) : (
                  filtered.map((match) => {
                    const teamA = match.match_players.filter(
                      (mp) => mp.team === 'TEAM_A'
                    )
                    const teamB = match.match_players.filter(
                      (mp) => mp.team === 'TEAM_B'
                    )
                    const teamAWon = teamA.some((mp) => mp.is_winner)

                    const scoreSets: [number, number][] =
                      match.match_sets && match.match_sets.length > 0
                        ? match.match_sets.map((s) => [s.team_a_score, s.team_b_score])
                        : teamAWon
                          ? [[1, 0]]
                          : [[0, 1]]

                    const isMyMatch = match.match_players.some(
                      (mp) => mp.user_id === user?.id
                    )

                    return (
                      <React.Fragment key={match.id}>
                      <tr
                        style={
                          isMyMatch
                            ? { background: 'oklch(0.62 0.16 150 / 0.04)' }
                            : undefined
                        }
                      >
                        <td className="tabular">{fmtDate(match.played_at)}</td>
                        <td>
                          <span className="chip">
                            {match.mode === 'SINGLES' ? 'Đơn' : 'Đôi'}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                            {teamA.map((mp) => (
                              <span
                                key={mp.user_id}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 4,
                                }}
                              >
                                <PlayerChip
                                  name={mp.profiles.full_name}
                                  avatarText={getInitials(mp.profiles.full_name)}
                                />
                                {mp.user_id === user?.id && (
                                  <span
                                    style={{
                                      fontSize: 10,
                                      color: 'var(--primary)',
                                      fontWeight: 700,
                                    }}
                                  >
                                    (bạn)
                                  </span>
                                )}
                              </span>
                            ))}
                            {teamAWon && (
                              <span
                                style={{
                                  fontSize: 11,
                                  fontWeight: 700,
                                  color: 'var(--win)',
                                }}
                              >
                                Thắng
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          <ScoreSets sets={scoreSets} />
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                            {teamB.map((mp) => (
                              <span
                                key={mp.user_id}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 4,
                                }}
                              >
                                <PlayerChip
                                  name={mp.profiles.full_name}
                                  avatarText={getInitials(mp.profiles.full_name)}
                                />
                                {mp.user_id === user?.id && (
                                  <span
                                    style={{
                                      fontSize: 10,
                                      color: 'var(--primary)',
                                      fontWeight: 700,
                                    }}
                                  >
                                    (bạn)
                                  </span>
                                )}
                              </span>
                            ))}
                            {!teamAWon && (
                              <span
                                style={{
                                  fontSize: 11,
                                  fontWeight: 700,
                                  color: 'var(--win)',
                                }}
                              >
                                Thắng
                              </span>
                            )}
                          </div>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span
                            className="chip"
                            style={{
                              background:
                                match.status === 'APPROVED'
                                  ? 'oklch(0.62 0.16 150 / 0.12)'
                                  : match.status === 'PENDING'
                                    ? 'oklch(0.75 0.15 80 / 0.12)'
                                    : 'oklch(0.62 0.20 25 / 0.12)',
                              color:
                                match.status === 'APPROVED'
                                  ? 'var(--win)'
                                  : match.status === 'PENDING'
                                    ? 'oklch(0.55 0.15 80)'
                                    : 'var(--loss)',
                            }}
                          >
                            {match.status === 'APPROVED'
                              ? 'Đã duyệt'
                              : match.status === 'PENDING'
                                ? 'Chờ duyệt'
                                : 'Từ chối'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                            {match.youtube_url && (
                              <button
                                aria-label="Xem video trận đấu"
                                onClick={() =>
                                  setExpandedVideoMatchId(
                                    expandedVideoMatchId === match.id ? null : match.id
                                  )
                                }
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  cursor: 'pointer',
                                  color: 'var(--loss)',
                                  padding: 4,
                                  borderRadius: 4,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                }}
                              >
                                <Icon name="youtube" size={20} />
                              </button>
                            )}
                            {isAdmin && (
                              <button
                                aria-label="Chỉnh sửa link YouTube"
                                onClick={() =>
                                  setEditingYoutubeMatchId(
                                    editingYoutubeMatchId === match.id ? null : match.id
                                  )
                                }
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  cursor: 'pointer',
                                  color: 'var(--text-muted)',
                                  padding: 4,
                                  borderRadius: 4,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                }}
                              >
                                <Icon name="edit" size={16} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                      {editingYoutubeMatchId === match.id && (
                        <tr key={`${match.id}-edit`}>
                          <td colSpan={7} style={{ padding: '8px 12px' }}>
                            <YouTubeUrlForm
                              matchId={match.id}
                              currentUrl={match.youtube_url}
                              onSave={handleYoutubeSave}
                              onCancel={() => setEditingYoutubeMatchId(null)}
                            />
                          </td>
                        </tr>
                      )}

                      </React.Fragment>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* YouTube video modal */}
      {expandedVideoMatchId && (() => {
        const match = matches.find((m) => m.id === expandedVideoMatchId)
        return match?.youtube_url ? (
          <YouTubeEmbed
            youtubeUrl={match.youtube_url}
            onClose={() => setExpandedVideoMatchId(null)}
          />
        ) : null
      })()}
    </>
  )
}
