import { useState, useEffect } from 'react'
import { PageHeader } from '../components/PageHeader'
import { TierBadge } from '../components/TierBadge'
import { Sparkline } from '../components/Sparkline'
import { Icon } from '../components/Icon'
import { NoClubPrompt } from '../components/NoClubPrompt'
import { useAuth } from '../contexts/AuthContext'
import { useClub } from '../contexts/ClubContext'
import { getUserProfile, getLeaderboard } from '../services/leaderboard'
import { TIERS } from '../utils/tiers'
import { fmtDate } from '../utils/formatters'
import type { UserProfileWithStats, LeaderboardEntry, PartnerStat, NemesisStat } from '../services/leaderboard'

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

// ============ Tier progress segments ============

const TIER_SEGMENTS = [
  { key: 'bronze', start: 1000, end: 1200, color: 'oklch(0.65 0.12 50 / 0.25)', label: 'Bronze' },
  { key: 'silver', start: 1200, end: 1400, color: 'oklch(0.72 0.02 250 / 0.30)', label: 'Silver' },
  { key: 'gold', start: 1400, end: 1600, color: 'oklch(0.80 0.15 85 / 0.30)', label: 'Gold' },
  { key: 'platinum', start: 1600, end: 1800, color: 'oklch(0.78 0.06 200 / 0.30)', label: 'Platinum' },
  { key: 'diamond', start: 1800, end: 2000, color: 'oklch(0.78 0.13 220 / 0.30)', label: 'Diamond' },
]

const TIER_MIN = 1000
const TIER_MAX = 2000
const TIER_RANGE = TIER_MAX - TIER_MIN

// ============ ProfilePage ============

export default function ProfilePage() {
  const { user, profile } = useAuth()
  const { activeClub } = useClub()

  const [userStats, setUserStats] = useState<UserProfileWithStats | null>(null)
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    if (!activeClub) {
      setLoading(false)
      return
    }

    let cancelled = false

    async function load() {
      try {
        setLoading(true)
        setError(null)

        const clubId = activeClub!.club.id
        const [stats, lb] = await Promise.all([
          getUserProfile(user!.id, clubId),
          getLeaderboard(clubId),
        ])

        if (!cancelled) {
          setUserStats(stats)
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
  }, [user, activeClub?.club.id])

  // Derived data
  const displayName = userStats?.full_name || profile?.full_name || 'Bạn'
  const currentElo = userStats?.elo_rating ?? profile?.elo_rating ?? 1200
  const totalMatches = userStats?.total_matches ?? 0
  const wins = userStats?.wins ?? 0
  const losses = userStats?.losses ?? 0
  const winRate = userStats?.win_rate ?? 0
  const joinDate = userStats?.created_at ?? profile?.created_at ?? ''

  // Rank
  const rank = leaderboard.findIndex((e) => e.user_id === user?.id) + 1

  // Streak from leaderboard
  const myEntry = leaderboard.find((e) => e.user_id === user?.id)
  const currentStreak = myEntry?.current_streak ?? ''

  // ELO sparkline from recent matches
  const recentEloHistory = userStats?.recent_matches
    ? [...userStats.recent_matches]
        .reverse()
        .map((m, i) => ({ x: i, y: m.elo_after }))
    : []

  const eloValues = recentEloHistory.map((p) => p.y)
  const eloMax = eloValues.length > 0 ? Math.max(...eloValues) : currentElo

  // Tier progress: compute next tier info
  const nextTierEntry = Object.values(TIERS).find((t) => t.min > currentElo)
  const pointsToNext = nextTierEntry ? nextTierEntry.min - currentElo : 0
  const nextTierLabel = nextTierEntry?.label ?? 'Max'

  // Clamp ELO for progress bar display
  const clampedElo = Math.max(TIER_MIN, Math.min(TIER_MAX, currentElo))
  const eloPercent = ((clampedElo - TIER_MIN) / TIER_RANGE) * 100

  if (loading) {
    return (
      <>
        <PageHeader title="Trang cá nhân" />
        <div className="page-body" style={{ textAlign: 'center', padding: '60px 28px' }}>
          <p style={{ color: 'var(--text-muted)' }}>Đang tải dữ liệu...</p>
        </div>
      </>
    )
  }

  if (error) {
    return (
      <>
        <PageHeader title="Trang cá nhân" />
        <div className="page-body" style={{ textAlign: 'center', padding: '60px 28px' }}>
          <p style={{ color: 'var(--loss)' }}>{error}</p>
        </div>
      </>
    )
  }

  if (!activeClub) {
    return (
      <>
        <PageHeader title="Trang cá nhân" />
        <div className="page-body">
          <NoClubPrompt />
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Trang cá nhân"
        actions={
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn">
              <Icon name="edit" size={14} /> Chỉnh sửa
            </button>
            <button className="btn">
              <Icon name="settings" size={14} />
            </button>
          </div>
        }
      />
      <div className="page-body">
        {/* Hero card */}
        <div className="card" style={{ marginBottom: 16, padding: 0, overflow: 'hidden' }}>
          {/* Cover gradient */}
          <div
            style={{
              height: 120,
              background: 'linear-gradient(120deg, var(--court-500), var(--court-700))',
              position: 'relative',
            }}
          >
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  'repeating-linear-gradient(0deg, transparent 0, transparent 28px, rgba(255,255,255,0.08) 28px, rgba(255,255,255,0.08) 30px), repeating-linear-gradient(90deg, transparent 0, transparent 28px, rgba(255,255,255,0.08) 28px, rgba(255,255,255,0.08) 30px)',
                opacity: 0.6,
              }}
            />
          </div>

          {/* Avatar overlapping cover */}
          <div style={{ padding: '0 24px', marginTop: -44, position: 'relative', zIndex: 1 }}>
            <div
              className="avatar xl"
              style={{ border: '4px solid var(--surface)', boxShadow: 'var(--shadow-md)' }}
            >
              {getInitials(displayName)}
            </div>
          </div>

          {/* Profile info — fully below cover */}
          <div
            style={{
              padding: '12px 24px 24px',
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              gap: 20,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ flex: 1, minWidth: 200 }}>
              <h1 style={{ fontSize: 26 }}>{displayName}</h1>
              <div
                style={{
                  display: 'flex',
                  gap: 8,
                  alignItems: 'center',
                  marginTop: 6,
                  flexWrap: 'wrap',
                }}
              >
                <TierBadge elo={currentElo} />
                <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                  · #{rank || '—'} CLB
                  {joinDate && ` · Tham gia ${fmtDate(joinDate)}`}
                </span>
              </div>
            </div>

            {/* Quick stats */}
            <div style={{ display: 'flex', gap: 24 }}>
              <div style={{ textAlign: 'center' }}>
                <div
                  style={{
                    fontSize: 11,
                    color: 'var(--text-faint)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    fontWeight: 600,
                  }}
                >
                  ELO
                </div>
                <div
                  className="tabular"
                  style={{
                    fontFamily: 'Bricolage Grotesque, sans-serif',
                    fontSize: 28,
                    fontWeight: 600,
                    color: 'var(--primary)',
                  }}
                >
                  {currentElo}
                </div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div
                  style={{
                    fontSize: 11,
                    color: 'var(--text-faint)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    fontWeight: 600,
                  }}
                >
                  Win %
                </div>
                <div
                  className="tabular"
                  style={{
                    fontFamily: 'Bricolage Grotesque, sans-serif',
                    fontSize: 28,
                    fontWeight: 600,
                  }}
                >
                  {totalMatches > 0 ? Math.round(winRate) : 0}%
                </div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div
                  style={{
                    fontSize: 11,
                    color: 'var(--text-faint)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    fontWeight: 600,
                  }}
                >
                  Trận
                </div>
                <div
                  className="tabular"
                  style={{
                    fontFamily: 'Bricolage Grotesque, sans-serif',
                    fontSize: 28,
                    fontWeight: 600,
                  }}
                >
                  {totalMatches}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Tier progress bar */}
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-head">
            <h3>Tiến độ lên hạng</h3>
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              {pointsToNext > 0 ? (
                <>
                  Còn{' '}
                  <b style={{ color: 'var(--text)' }}>{pointsToNext}</b> điểm để lên{' '}
                  {nextTierLabel}
                </>
              ) : (
                <b style={{ color: 'var(--text)' }}>Hạng cao nhất!</b>
              )}
            </span>
          </div>
          <div
            style={{
              position: 'relative',
              height: 38,
              background: 'var(--surface-2)',
              borderRadius: 10,
              overflow: 'hidden',
            }}
          >
            {TIER_SEGMENTS.map((seg) => {
              const left = ((seg.start - TIER_MIN) / TIER_RANGE) * 100
              const width = ((seg.end - seg.start) / TIER_RANGE) * 100
              return (
                <div
                  key={seg.key}
                  style={{
                    position: 'absolute',
                    left: left + '%',
                    width: width + '%',
                    top: 0,
                    bottom: 0,
                    background: seg.color,
                    borderRight: '1px solid var(--border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 11,
                    fontWeight: 700,
                    color: 'var(--text-muted)',
                  }}
                >
                  {seg.label}
                </div>
              )
            })}
            {/* Current position marker */}
            <div
              style={{
                position: 'absolute',
                left: eloPercent + '%',
                top: -4,
                bottom: -4,
                width: 3,
                background: 'var(--primary)',
                borderRadius: 2,
                boxShadow: '0 0 0 4px oklch(0.62 0.18 145 / 0.2)',
              }}
            >
              <div
                className="tabular"
                style={{
                  position: 'absolute',
                  top: -22,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  background: 'var(--primary)',
                  color: 'white',
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 4,
                  whiteSpace: 'nowrap',
                }}
              >
                {currentElo}
              </div>
            </div>
          </div>
        </div>

        {/* ELO chart + Detailed stats */}
        <div className="grid-content">
          {/* ELO sparkline chart */}
          <div className="card">
            <div className="card-head">
              <h3>Biểu đồ phong độ</h3>
              <div className="seg">
                <button className="active">{recentEloHistory.length} trận</button>
              </div>
            </div>
            {recentEloHistory.length > 1 ? (
              <Sparkline
                points={recentEloHistory}
                color="var(--court-500)"
                width={600}
                height={180}
              />
            ) : (
              <div
                style={{
                  height: 180,
                  display: 'grid',
                  placeItems: 'center',
                  color: 'var(--text-faint)',
                  fontSize: 13,
                }}
              >
                Cần ít nhất 2 trận để hiển thị biểu đồ
              </div>
            )}
          </div>

          {/* Detailed stats */}
          <div className="card">
            <div className="card-head">
              <h3>Thống kê chi tiết</h3>
            </div>
            <div className="stack" style={{ gap: 10, fontSize: 14 }}>
              {(
                [
                  ['Trận thắng', wins, 'var(--win)'],
                  ['Trận thua', losses, 'var(--loss)'],
                  ['Streak hiện tại', currentStreak || '—', 'var(--text)'],
                  ['ELO cao nhất', eloMax, 'var(--text)'],
                  ['Sân hay chơi', userStats?.favorite_court ?? '—', 'var(--text)'],
                  ['Loại trận yêu thích', userStats?.favorite_mode ?? '—', 'var(--text)'],
                ] as [string, string | number, string][]
              ).map(([label, value, color]) => (
                <div
                  key={label}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '6px 0',
                    borderBottom: '1px solid var(--border)',
                  }}
                >
                  <span style={{ color: 'var(--text-muted)' }}>{label}</span>
                  <span className="tabular" style={{ fontWeight: 600, color }}>
                    {value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Golden partners + Nemeses */}
        <div className="grid-half" style={{ marginTop: 16 }}>
          {/* Golden partners */}
          <div className="card">
            <div className="card-head">
              <h3>🤝 Đồng đội vàng</h3>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Tỷ lệ thắng cao nhất</span>
            </div>
            <div className="stack" style={{ gap: 0 }}>
              {userStats?.golden_partners && userStats.golden_partners.length > 0 ? (
                userStats.golden_partners.map((partner: PartnerStat, i: number) => (
                  <div
                    key={partner.user_id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 0',
                      borderBottom:
                        i < userStats.golden_partners.length - 1
                          ? '1px solid var(--border)'
                          : 'none',
                    }}
                  >
                    <div className="avatar sm">{getInitials(partner.full_name)}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: 14,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {partner.full_name}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {partner.wins}T / {partner.together - partner.wins}B · {partner.together} trận
                      </div>
                    </div>
                    <div
                      style={{
                        fontWeight: 700,
                        color: 'var(--win)',
                        fontSize: 16,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {partner.win_rate}%
                    </div>
                  </div>
                ))
              ) : (
                <div
                  style={{ padding: 14, color: 'var(--text-faint)', fontSize: 13, textAlign: 'center' }}
                >
                  Chưa có dữ liệu đồng đội
                </div>
              )}
            </div>
          </div>

          {/* Nemeses */}
          <div className="card">
            <div className="card-head">
              <h3>⚔️ Khắc tinh</h3>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Hay thua trước</span>
            </div>
            <div className="stack" style={{ gap: 0 }}>
              {userStats?.nemeses && userStats.nemeses.length > 0 ? (
                userStats.nemeses.map((nemesis: NemesisStat, i: number) => (
                  <div
                    key={nemesis.user_id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 0',
                      borderBottom:
                        i < userStats.nemeses.length - 1 ? '1px solid var(--border)' : 'none',
                    }}
                  >
                    <div className="avatar sm">{getInitials(nemesis.full_name)}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: 14,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {nemesis.full_name}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {nemesis.losses} lần thua · {nemesis.faced} trận gặp nhau
                      </div>
                    </div>
                    <div
                      style={{
                        fontWeight: 700,
                        color: 'var(--loss)',
                        fontSize: 16,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {nemesis.loss_rate}%
                    </div>
                  </div>
                ))
              ) : (
                <div
                  style={{ padding: 14, color: 'var(--text-faint)', fontSize: 13, textAlign: 'center' }}
                >
                  Chưa có khắc tinh nào — bạn đang chơi tốt!
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
