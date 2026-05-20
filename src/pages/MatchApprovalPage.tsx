import { useState, useEffect, useCallback } from 'react'
import { PageHeader } from '../components/PageHeader'
import { Icon } from '../components/Icon'
import { PlayerChip } from '../components/PlayerChip'
import { ScoreSets } from '../components/ScoreSets'
import { TierBadge } from '../components/TierBadge'
import { useAuth } from '../contexts/AuthContext'
import { useClub } from '../contexts/ClubContext'
import { getPendingMatches, approveMatch, rejectMatch } from '../services/matches'
import { fmtDate } from '../utils/formatters'
import type { MatchWithPlayers } from '../services/matches'

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .slice(-2)
    .join('')
    .toUpperCase()
}

export default function MatchApprovalPage() {
  const { profile } = useAuth()
  const { activeClub } = useClub()
  const [matches, setMatches] = useState<MatchWithPlayers[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [processing, setProcessing] = useState<string | null>(null)

  const clubId = activeClub?.club.id

  const loadMatches = useCallback(async () => {
    if (!clubId) return
    try {
      setLoading(true)
      setError(null)
      const data = await getPendingMatches(clubId)
      setMatches(data)
    } catch {
      setError('Không thể tải danh sách trận đấu chờ duyệt.')
    } finally {
      setLoading(false)
    }
  }, [clubId])

  useEffect(() => {
    if (!activeClub) return
    loadMatches()
  }, [loadMatches, activeClub])

  const handleApprove = async (matchId: string) => {
    setProcessing(matchId)
    try {
      await approveMatch(matchId)
      setMatches((prev) => prev.filter((m) => m.id !== matchId))
    } catch {
      setError('Không thể duyệt trận đấu. Vui lòng thử lại.')
    } finally {
      setProcessing(null)
    }
  }

  const handleReject = async (matchId: string) => {
    setProcessing(matchId)
    try {
      await rejectMatch(matchId)
      setMatches((prev) => prev.filter((m) => m.id !== matchId))
    } catch {
      setError('Không thể từ chối trận đấu. Vui lòng thử lại.')
    } finally {
      setProcessing(null)
    }
  }

  if (profile?.role !== 'ADMIN') {
    return (
      <>
        <PageHeader title="Duyệt trận đấu" sub="Không có quyền truy cập" />
        <div className="page-body" style={{ textAlign: 'center', padding: '60px 28px' }}>
          <p style={{ color: 'var(--loss)' }}>Chỉ admin mới có quyền duyệt trận đấu.</p>
        </div>
      </>
    )
  }

  if (loading) {
    return (
      <>
        <PageHeader title="Duyệt trận đấu" sub="Đang tải..." />
        <div className="page-body" style={{ textAlign: 'center', padding: '60px 28px' }}>
          <p style={{ color: 'var(--text-muted)' }}>Đang tải dữ liệu...</p>
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Duyệt trận đấu"
        sub={`${matches.length} trận đang chờ duyệt`}
      />
      <div className="page-body">
        {error && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: 10,
              background: 'oklch(0.62 0.20 25 / 0.08)',
              border: '1px solid oklch(0.62 0.20 25 / 0.20)',
              color: 'var(--loss)',
              fontSize: 13,
              fontWeight: 500,
              marginBottom: 14,
            }}
          >
            {error}
          </div>
        )}

        {matches.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: 40 }}>
            <Icon name="check" size={32} />
            <p style={{ color: 'var(--text-muted)', marginTop: 12 }}>
              Không có trận đấu nào chờ duyệt.
            </p>
          </div>
        ) : (
          <div className="stack" style={{ gap: 14 }}>
            {matches.map((match) => {
              const teamA = match.match_players.filter((mp) => mp.team === 'TEAM_A')
              const teamB = match.match_players.filter((mp) => mp.team === 'TEAM_B')
              const winnerTeam = teamA.some((mp) => mp.is_winner) ? 'A' : 'B'
              const isProcessing = processing === match.id

              return (
                <div key={match.id} className="card" style={{ padding: 0 }}>
                  {/* Header */}
                  <div
                    style={{
                      padding: '14px 18px',
                      borderBottom: '1px solid var(--border)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      flexWrap: 'wrap',
                    }}
                  >
                    <span className="chip">
                      {match.mode === 'SINGLES' ? 'Đơn' : 'Đôi'}
                    </span>
                    <span
                      className="tabular"
                      style={{ fontSize: 13, color: 'var(--text-muted)' }}
                    >
                      {fmtDate(match.played_at)}
                    </span>
                    {match.court && (
                      <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                        📍 {match.court}
                      </span>
                    )}
                    <span
                      style={{
                        marginLeft: 'auto',
                        fontSize: 12,
                        color: 'oklch(0.55 0.15 80)',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <Icon name="history" size={14} />
                      Chờ duyệt
                    </span>
                  </div>

                  {/* Teams */}
                  <div
                    style={{
                      padding: '14px 18px',
                      display: 'grid',
                      gridTemplateColumns: '1fr auto 1fr',
                      gap: 14,
                      alignItems: 'center',
                    }}
                  >
                    {/* Team A */}
                    <div>
                      <div
                        className="label"
                        style={{
                          marginBottom: 8,
                          color: winnerTeam === 'A' ? 'var(--win)' : undefined,
                        }}
                      >
                        Đội A {winnerTeam === 'A' && '🏆'}
                      </div>
                      <div className="stack" style={{ gap: 6 }}>
                        {teamA.map((mp) => (
                          <div key={mp.user_id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <PlayerChip
                              name={mp.profiles.full_name}
                              avatarText={getInitials(mp.profiles.full_name)}
                            />
                            <TierBadge elo={mp.profiles.elo_rating} />
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Score */}
                    <div style={{ textAlign: 'center' }}>
                      {match.match_sets.length > 0 ? (
                        <ScoreSets
                          sets={match.match_sets.map((s) => [s.team_a_score, s.team_b_score])}
                        />
                      ) : (
                        <span style={{ color: 'var(--text-faint)', fontSize: 13 }}>
                          Không có tỉ số
                        </span>
                      )}
                    </div>

                    {/* Team B */}
                    <div style={{ textAlign: 'right' }}>
                      <div
                        className="label"
                        style={{
                          marginBottom: 8,
                          color: winnerTeam === 'B' ? 'var(--win)' : undefined,
                        }}
                      >
                        {winnerTeam === 'B' && '🏆 '}Đội B
                      </div>
                      <div className="stack" style={{ gap: 6, alignItems: 'flex-end' }}>
                        {teamB.map((mp) => (
                          <div key={mp.user_id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <TierBadge elo={mp.profiles.elo_rating} />
                            <PlayerChip
                              name={mp.profiles.full_name}
                              avatarText={getInitials(mp.profiles.full_name)}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div
                    style={{
                      padding: '12px 18px',
                      borderTop: '1px solid var(--border)',
                      display: 'flex',
                      gap: 10,
                      justifyContent: 'flex-end',
                    }}
                  >
                    <button
                      className="btn"
                      disabled={isProcessing}
                      onClick={() => handleReject(match.id)}
                      style={{
                        color: 'var(--loss)',
                        borderColor: 'oklch(0.62 0.20 25 / 0.25)',
                      }}
                    >
                      {isProcessing ? 'Đang xử lý...' : (
                        <>
                          <Icon name="x" size={16} /> Từ chối
                        </>
                      )}
                    </button>
                    <button
                      className="btn primary"
                      disabled={isProcessing}
                      onClick={() => handleApprove(match.id)}
                    >
                      {isProcessing ? 'Đang xử lý...' : (
                        <>
                          <Icon name="check" size={16} /> Duyệt & Cập nhật ELO
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </>
  )
}
