import { useState, useEffect, useMemo } from 'react'
import { PageHeader } from '../components/PageHeader'
import { TierBadge } from '../components/TierBadge'
import { Sparkline } from '../components/Sparkline'
import { Icon } from '../components/Icon'
import { useAuth } from '../contexts/AuthContext'
import { useClub } from '../contexts/ClubContext'
import { NoClubPrompt } from '../components/NoClubPrompt'
import { getLeaderboard, getEloHistory } from '../services/leaderboard'
import type { LeaderboardEntry } from '../services/leaderboard'

const PODIUM_STYLES = [
  { color: 'var(--podium-gold)', marginTop: 0 },
  { color: 'var(--podium-silver)', marginTop: 18 },
  { color: 'var(--podium-bronze)', marginTop: 28 },
]

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .slice(-2)
    .join('')
    .toUpperCase()
}

export default function LeaderboardPage() {
  const { user } = useAuth()
  const { activeClub } = useClub()
  const [entries, setEntries] = useState<LeaderboardEntry[]>([])
  const [eloHistory, setEloHistory] = useState<Map<string, { elo_after: number; played_at: string }[]>>(new Map())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mode, setMode] = useState<'singles' | 'doubles'>('singles')
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!activeClub) return

    let cancelled = false
    const clubId = activeClub.club.id

    async function load() {
      try {
        setLoading(true)
        setError(null)
        const [data, history] = await Promise.all([
          getLeaderboard(clubId),
          getEloHistory(clubId, 10),
        ])
        if (!cancelled) {
          setEntries(data)
          setEloHistory(history)
        }
      } catch (err) {
        if (!cancelled) {
          setError('Không thể tải bảng xếp hạng. Vui lòng thử lại.')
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

  const filtered = useMemo(() => {
    if (!query.trim()) return entries
    const q = query.toLowerCase()
    return entries.filter((e) => e.full_name.toLowerCase().includes(q))
  }, [entries, query])

  const top3 = entries.slice(0, 3)

  if (!activeClub) {
    return (
      <>
        <PageHeader title="Bảng xếp hạng" />
        <div className="page-body">
          <NoClubPrompt />
        </div>
      </>
    )
  }

  if (loading) {
    return (
      <>
        <PageHeader
          title="Bảng xếp hạng"
          sub="Đang tải..."
        />
        <div className="page-body" style={{ textAlign: 'center', padding: '60px 28px' }}>
          <p style={{ color: 'var(--text-muted)' }}>Đang tải bảng xếp hạng...</p>
        </div>
      </>
    )
  }

  if (error) {
    return (
      <>
        <PageHeader title="Bảng xếp hạng" sub="Lỗi" />
        <div className="page-body" style={{ textAlign: 'center', padding: '60px 28px' }}>
          <p style={{ color: 'var(--loss)' }}>{error}</p>
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Bảng xếp hạng"
        sub={`${entries.length} thành viên · cập nhật theo thời gian thực`}
        actions={
          <div className="seg">
            <button
              className={mode === 'singles' ? 'active' : ''}
              onClick={() => setMode('singles')}
            >
              Đơn
            </button>
            <button
              className={mode === 'doubles' ? 'active' : ''}
              onClick={() => setMode('doubles')}
            >
              Đôi
            </button>
          </div>
        }
      />
      <div className="page-body">
        {/* Top 3 podium */}
        {top3.length > 0 && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${Math.min(top3.length, 3)}, 1fr)`,
              gap: 14,
              marginBottom: 20,
            }}
          >
            {top3.map((entry, i) => {
              const podium = PODIUM_STYLES[i]
              const winRate =
                entry.total_matches > 0
                  ? Math.round((entry.wins / entry.total_matches) * 100)
                  : 0

              return (
                <div
                  key={entry.user_id}
                  className="card"
                  style={{
                    textAlign: 'center',
                    position: 'relative',
                    overflow: 'hidden',
                    marginTop: podium.marginTop,
                    padding: '24px 16px',
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      height: 4,
                      background: podium.color,
                    }}
                  />
                  <div
                    style={{
                      fontSize: 22,
                      fontWeight: 800,
                      color: podium.color,
                      fontFamily: 'Bricolage Grotesque',
                    }}
                  >
                    #{i + 1}
                  </div>
                  <div className="avatar lg" style={{ margin: '8px auto' }}>
                    {getInitials(entry.full_name)}
                  </div>
                  <div style={{ fontWeight: 700, fontSize: 15, marginTop: 6 }}>
                    {entry.full_name}
                  </div>
                  <div style={{ margin: '8px 0' }}>
                    <TierBadge elo={entry.elo_rating} />
                  </div>
                  <div
                    style={{
                      fontFamily: 'Bricolage Grotesque',
                      fontSize: 24,
                      fontWeight: 600,
                      fontVariantNumeric: 'tabular-nums',
                      letterSpacing: '-0.02em',
                    }}
                  >
                    {entry.elo_rating}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                    {entry.wins}T · {entry.losses}B · {winRate}%
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Search + table */}
        <div className="card" style={{ padding: 0 }}>
          <div
            style={{
              padding: '14px 16px',
              display: 'flex',
              gap: 10,
              borderBottom: '1px solid var(--border)',
              alignItems: 'center',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ position: 'relative', flex: '1 1 220px', minWidth: 200 }}>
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
                placeholder="Tìm thành viên..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                style={{ paddingLeft: 34 }}
              />
            </div>
            <button className="btn sm">
              <Icon name="filter" size={14} /> Bộ lọc
            </button>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th style={{ width: 60 }}>#</th>
                  <th>Thành viên</th>
                  <th>Tier</th>
                  <th style={{ textAlign: 'right' }}>ELO</th>
                  <th style={{ textAlign: 'center' }}>T/B</th>
                  <th style={{ textAlign: 'center' }}>Win %</th>
                  <th style={{ textAlign: 'center' }}>Streak</th>
                  <th style={{ width: 120 }}>Phong độ</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((entry) => {
                  const isMe = user?.id === entry.user_id
                  const winRate =
                    entry.total_matches > 0
                      ? Math.round((entry.wins / entry.total_matches) * 100)
                      : 0
                  const history = eloHistory.get(entry.user_id) ?? []
                  const points = history.length >= 2
                    ? history.map((h, i) => ({ x: i, y: h.elo_after }))
                    : [{ x: 0, y: entry.elo_rating }, { x: 1, y: entry.elo_rating }]
                  const streakIsWin = entry.current_streak.startsWith('W')
                  const trendUp = points.length >= 2 && points[points.length - 1].y >= points[0].y

                  return (
                    <tr
                      key={entry.user_id}
                      className={isMe ? 'highlight-row' : ''}
                    >
                      <td
                        className="tabular"
                        style={{
                          fontWeight: 700,
                          color:
                            entry.rank <= 3
                              ? 'var(--primary)'
                              : 'var(--text-muted)',
                        }}
                      >
                        {entry.rank}
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div className="avatar sm">
                            {getInitials(entry.full_name)}
                          </div>
                          <div>
                            <div style={{ fontWeight: isMe ? 700 : 600 }}>
                              {entry.full_name}
                              {isMe && (
                                <span
                                  style={{
                                    color: 'var(--primary)',
                                    marginLeft: 6,
                                    fontSize: 12,
                                  }}
                                >
                                  (bạn)
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <TierBadge elo={entry.elo_rating} />
                      </td>
                      <td
                        className="tabular"
                        style={{ textAlign: 'right', fontWeight: 700, fontSize: 15 }}
                      >
                        {entry.elo_rating}
                      </td>
                      <td
                        style={{ textAlign: 'center', fontSize: 13 }}
                        className="tabular"
                      >
                        {entry.wins}/{entry.losses}
                      </td>
                      <td style={{ textAlign: 'center' }} className="tabular">
                        {winRate}%
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        {entry.current_streak && (
                          <span
                            className={`chip ${streakIsWin ? 'win' : 'loss'}`}
                            style={{ fontSize: 11 }}
                          >
                            {entry.current_streak}
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '8px 12px' }}>
                        <Sparkline
                          points={points}
                          color={
                            trendUp ? 'var(--win)' : 'var(--loss)'
                          }
                          width={100}
                          height={30}
                          fill={false}
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  )
}
