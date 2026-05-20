import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { StatTile } from '../components/StatTile'
import { Sparkline } from '../components/Sparkline'
import { ScoreSets } from '../components/ScoreSets'
import { PlayerChip } from '../components/PlayerChip'
import { Icon } from '../components/Icon'
import { useAuth } from '../contexts/AuthContext'
import { useClub } from '../contexts/ClubContext'
import { NoClubPrompt } from '../components/NoClubPrompt'
import { getUserProfile, getLeaderboard } from '../services/leaderboard'
import { getRecentClubMatches } from '../services/matches'
import { fmtDateShort } from '../utils/formatters'
import type { UserProfileWithStats, LeaderboardEntry } from '../services/leaderboard'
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

function getFirstName(fullName: string): string {
  const parts = fullName.split(' ').filter(Boolean)
  return parts[parts.length - 1] || fullName
}

// ============ Dashboard Page ============

export default function DashboardPage() {
  const { user, profile } = useAuth()
  const { activeClub } = useClub()
  const navigate = useNavigate()

  const [userStats, setUserStats] = useState<UserProfileWithStats | null>(null)
  const [recentMatches, setRecentMatches] = useState<MatchWithPlayers[]>([])
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user || !activeClub) return

    const clubId = activeClub.club.id
    let cancelled = false

    async function load() {
      try {
        setLoading(true)
        setError(null)

        const [stats, matches, lb] = await Promise.all([
          getUserProfile(user!.id, clubId),
          getRecentClubMatches(clubId, 5),
          getLeaderboard(clubId),
        ])

        if (!cancelled) {
          setUserStats(stats)
          setRecentMatches(matches)
          setLeaderboard(lb)
        }
      } catch (err) {
        if (!cancelled) {
          setError('Không thể tải dữ liệu. Vui lòng thử lại.')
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
  }, [user, activeClub])

  // Compute derived data
  const displayName = profile?.full_name || userStats?.full_name || 'Bạn'
  const currentElo = userStats?.elo_rating ?? activeClub?.membership.elo_rating ?? 1200
  const totalMatches = userStats?.total_matches ?? 0
  const wins = userStats?.wins ?? 0
  const losses = userStats?.losses ?? 0
  const winRate = userStats?.win_rate ?? 0

  // Rank in club
  const rank = leaderboard.findIndex((e) => e.user_id === user?.id) + 1

  // ELO sparkline from recent matches (up to 14)
  const recentEloHistory = userStats?.recent_matches
    ? [...userStats.recent_matches]
        .reverse()
        .map((m, i) => ({ x: i, y: m.elo_after }))
    : []

  // Sparkline stats
  const eloValues = recentEloHistory.map((p) => p.y)
  const eloMax = eloValues.length > 0 ? Math.max(...eloValues) : currentElo
  const eloMin = eloValues.length > 0 ? Math.min(...eloValues) : currentElo
  const eloChange =
    eloValues.length >= 2 ? eloValues[eloValues.length - 1] - eloValues[0] : 0

  // Last match ELO change
  const lastEloChange =
    userStats?.recent_matches && userStats.recent_matches.length > 0
      ? userStats.recent_matches[0].elo_change
      : 0

  // Current streak from leaderboard
  const myLeaderboardEntry = leaderboard.find((e) => e.user_id === user?.id)
  const currentStreak = myLeaderboardEntry?.current_streak ?? ''

  // Top 5 players
  const top5 = leaderboard.slice(0, 5)

  // Today's date formatted
  const todayStr = new Date().toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  })

  if (!activeClub) {
    return (
      <>
        <PageHeader title="Trang chủ" />
        <div className="page-body">
          <NoClubPrompt />
        </div>
      </>
    )
  }

  if (loading) {
    return (
      <>
        <PageHeader title={`Chào, ${getFirstName(displayName)} 👋`} sub="Đang tải..." />
        <div className="page-body" style={{ textAlign: 'center', padding: '60px 28px' }}>
          <p style={{ color: 'var(--text-muted)' }}>Đang tải dữ liệu...</p>
        </div>
      </>
    )
  }

  if (error) {
    return (
      <>
        <PageHeader title={`Chào, ${getFirstName(displayName)} 👋`} sub="Lỗi" />
        <div className="page-body" style={{ textAlign: 'center', padding: '60px 28px' }}>
          <p style={{ color: 'var(--loss)' }}>{error}</p>
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title={`Chào, ${getFirstName(displayName)} 👋`}
        sub={`Hôm nay ${todayStr} — sẵn sàng vào sân?`}
        actions={
          <button className="btn primary" onClick={() => navigate('/record')}>
            <Icon name="plus-circle" size={16} /> Ghi kết quả
          </button>
        }
      />
      <div className="page-body">
        {/* Stat tiles grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 14,
            marginBottom: 20,
          }}
        >
          <StatTile
            label="ELO hiện tại"
            value={<span className="tabular">{currentElo}</span>}
            trend={
              lastEloChange !== 0 ? (
                <>
                  <Icon
                    name={lastEloChange > 0 ? 'arrow-up' : 'arrow-down'}
                    size={12}
                  />{' '}
                  {lastEloChange > 0 ? '+' : ''}
                  {lastEloChange} sau trận gần nhất
                </>
              ) : undefined
            }
            accent
          >
            <div
              style={{
                position: 'absolute',
                right: -20,
                bottom: -20,
                width: 120,
                height: 120,
                borderRadius: '50%',
                background: 'rgba(255,255,255,0.08)',
              }}
            />
          </StatTile>

          <StatTile
            label="Hạng CLB"
            value={<span className="tabular">#{rank || '—'}</span>}
            trend={
              rank > 0 ? (
                <>
                  <Icon name="trophy" size={12} /> Top {leaderboard.length}
                </>
              ) : undefined
            }
          />

          <StatTile
            label="Tỷ lệ thắng"
            value={<span className="tabular">{winRate}%</span>}
          >
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {wins}T · {losses}B trên {totalMatches} trận
            </div>
          </StatTile>

          <StatTile
            label="Streak"
            value={
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {currentStreak || '—'}{' '}
                {currentStreak.startsWith('W') && <Icon name="flame" size={22} stroke={2} />}
              </span>
            }
          >
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {currentStreak
                ? currentStreak.startsWith('W')
                  ? `${currentStreak.slice(1)} trận thắng liên tiếp`
                  : `${currentStreak.slice(1)} trận thua liên tiếp`
                : 'Chưa có trận đấu'}
            </div>
          </StatTile>
        </div>

        {/* ELO chart + Notifications */}
        <div className="grid-content">
          {/* ELO Sparkline card */}
          <div className="card">
            <div className="card-head">
              <h3>Phong độ ELO — {recentEloHistory.length} trận gần nhất</h3>
            </div>
            {recentEloHistory.length > 1 ? (
              <Sparkline
                points={recentEloHistory}
                color="var(--court-500)"
                width={600}
                height={140}
              />
            ) : (
              <div
                style={{
                  height: 140,
                  display: 'grid',
                  placeItems: 'center',
                  color: 'var(--text-faint)',
                  fontSize: 13,
                }}
              >
                Cần ít nhất 2 trận để hiển thị biểu đồ
              </div>
            )}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: 14,
                marginTop: 14,
                paddingTop: 14,
                borderTop: '1px solid var(--border)',
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: 11,
                    color: 'var(--text-faint)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    fontWeight: 600,
                  }}
                >
                  Cao nhất
                </div>
                <div
                  style={{
                    fontSize: 18,
                    fontWeight: 600,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {eloMax}
                </div>
              </div>
              <div>
                <div
                  style={{
                    fontSize: 11,
                    color: 'var(--text-faint)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    fontWeight: 600,
                  }}
                >
                  Thấp nhất
                </div>
                <div
                  style={{
                    fontSize: 18,
                    fontWeight: 600,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {eloMin}
                </div>
              </div>
              <div>
                <div
                  style={{
                    fontSize: 11,
                    color: 'var(--text-faint)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    fontWeight: 600,
                  }}
                >
                  Thay đổi {recentEloHistory.length} trận
                </div>
                <div
                  style={{
                    fontSize: 18,
                    fontWeight: 600,
                    color: eloChange >= 0 ? 'var(--win)' : 'var(--loss)',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {eloChange >= 0 ? '+' : ''}
                  {eloChange}
                </div>
              </div>
            </div>
          </div>

          {/* Notifications panel */}
          <div className="card">
            <div className="card-head">
              <h3>Thông báo</h3>
            </div>
            <div
              style={{
                textAlign: 'center',
                padding: '28px 14px',
                color: 'var(--text-faint)',
                fontSize: 13,
              }}
            >
              Chưa có thông báo mới
            </div>
          </div>
        </div>

        {/* Recent matches + Top CLB */}
        <div
          className="grid-content"
          style={{ marginTop: 16 }}
        >
          {/* Club recent matches */}
          <div className="card">
            <div className="card-head">
              <h3>Trận đấu gần nhất</h3>
              <a
                style={{
                  fontSize: 12,
                  color: 'var(--primary)',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
                onClick={() => navigate('/history')}
              >
                Xem tất cả →
              </a>
            </div>
            <div className="stack" style={{ gap: 10 }}>
              {recentMatches.length === 0 ? (
                <div
                  style={{
                    textAlign: 'center',
                    padding: '20px',
                    color: 'var(--text-faint)',
                    fontSize: 13,
                  }}
                >
                  Chưa có trận đấu nào
                </div>
              ) : (
                recentMatches.map((match) => {
                  const teamA = match.match_players.filter(
                    (mp) => mp.team === 'TEAM_A'
                  )
                  const teamB = match.match_players.filter(
                    (mp) => mp.team === 'TEAM_B'
                  )
                  const teamAWon = teamA.some((mp) => mp.is_winner)

                  const scoreSets: [number, number][] =
                    match.match_sets.length > 0
                      ? match.match_sets.map((s) => [s.team_a_score, s.team_b_score])
                      : teamAWon
                        ? [[1, 0]]
                        : [[0, 1]]

                  return (
                    <div
                      key={match.id}
                      style={{
                        padding: '12px 14px',
                        background: 'var(--surface-2)',
                        borderRadius: 11,
                        border: '1px solid var(--border)',
                      }}
                    >
                      {/* Header: mode + date */}
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: 10,
                        }}
                      >
                        <span className="chip">
                          {match.mode === 'SINGLES' ? 'Đơn' : 'Đôi'}
                        </span>
                        <span
                          style={{
                            fontSize: 12,
                            color: 'var(--text-muted)',
                          }}
                        >
                          {fmtDateShort(match.played_at)}
                        </span>
                      </div>

                      {/* Teams vs layout */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                        }}
                      >
                        {/* Team A */}
                        <div
                          style={{
                            flex: 1,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4,
                            alignItems: 'flex-start',
                          }}
                        >
                          {teamA.map((mp) => (
                            <PlayerChip
                              key={mp.user_id}
                              name={mp.profiles.full_name}
                              avatarText={getInitials(mp.profiles.full_name)}
                            />
                          ))}
                          {teamAWon && (
                            <span
                              style={{
                                fontSize: 11,
                                fontWeight: 700,
                                color: 'var(--win)',
                                marginTop: 2,
                              }}
                            >
                              Thắng
                            </span>
                          )}
                        </div>

                        {/* Score */}
                        <div
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: 2,
                            flexShrink: 0,
                          }}
                        >
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 600,
                              color: 'var(--text-faint)',
                              textTransform: 'uppercase',
                              letterSpacing: '0.05em',
                            }}
                          >
                            vs
                          </span>
                          <ScoreSets sets={scoreSets} />
                        </div>

                        {/* Team B */}
                        <div
                          style={{
                            flex: 1,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4,
                            alignItems: 'flex-end',
                          }}
                        >
                          {teamB.map((mp) => (
                            <PlayerChip
                              key={mp.user_id}
                              name={mp.profiles.full_name}
                              avatarText={getInitials(mp.profiles.full_name)}
                            />
                          ))}
                          {!teamAWon && (
                            <span
                              style={{
                                fontSize: 11,
                                fontWeight: 700,
                                color: 'var(--win)',
                                marginTop: 2,
                              }}
                            >
                              Thắng
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>

          {/* Top CLB sidebar */}
          <div className="card">
            <div className="card-head">
              <h3>Top CLB</h3>
              <a
                onClick={() => navigate('/leaderboard')}
                style={{
                  fontSize: 12,
                  color: 'var(--primary)',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                BXH →
              </a>
            </div>
            <div className="stack" style={{ gap: 8 }}>
              {top5.length === 0 ? (
                <div
                  style={{
                    textAlign: 'center',
                    padding: '20px',
                    color: 'var(--text-faint)',
                    fontSize: 13,
                  }}
                >
                  Chưa có dữ liệu
                </div>
              ) : (
                top5.map((p, i) => {
                  const isMe = p.user_id === user?.id
                  return (
                    <div
                      key={p.user_id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '8px 4px',
                        borderBottom:
                          i < top5.length - 1
                            ? '1px solid var(--border)'
                            : 'none',
                      }}
                    >
                      <div
                        style={{
                          width: 24,
                          fontWeight: 700,
                          fontVariantNumeric: 'tabular-nums',
                          color:
                            i < 3 ? 'var(--primary)' : 'var(--text-muted)',
                          fontSize: 14,
                        }}
                      >
                        {i + 1}
                      </div>
                      <div className="avatar sm">
                        {getInitials(p.full_name)}
                      </div>
                      <div
                        style={{
                          flex: 1,
                          minWidth: 0,
                          fontWeight: isMe ? 700 : 500,
                          fontSize: 13,
                        }}
                      >
                        {p.full_name}
                        {isMe && (
                          <span
                            style={{ color: 'var(--primary)', marginLeft: 4 }}
                          >
                            (bạn)
                          </span>
                        )}
                      </div>
                      <span
                        className="tabular"
                        style={{ fontWeight: 600, fontSize: 13 }}
                      >
                        {p.elo_rating}
                      </span>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
