import { useState, useEffect, useMemo, useCallback } from 'react'
import { PageHeader } from '../components/PageHeader'
import { Icon } from '../components/Icon'
import { ScoreSets } from '../components/ScoreSets'
import { TierBadge } from '../components/TierBadge'
import { NoClubPrompt } from '../components/NoClubPrompt'
import { useAuth } from '../contexts/AuthContext'
import { useClub } from '../contexts/ClubContext'
import { getMembers } from '../services/leaderboard'
import { recordMatch } from '../services/matches'
import type { MemberWithProfile } from '../services/memberships'
import type { RecordMatchResult } from '../services/matches'

type MatchType = 'singles' | 'doubles'
type ScoreRow = [string, string]

export default function RecordMatchPage() {
  const { user } = useAuth()
  const { activeClub } = useClub()

  // Player list
  const [players, setPlayers] = useState<MemberWithProfile[]>([])
  const [loadingPlayers, setLoadingPlayers] = useState(true)

  // Form state
  const [type, setType] = useState<MatchType>('singles')
  const [teamA1, setTeamA1] = useState('')
  const [teamA2, setTeamA2] = useState('')
  const [teamB1, setTeamB1] = useState('')
  const [teamB2, setTeamB2] = useState('')
  const [court, setCourt] = useState('')
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [sets, setSets] = useState<ScoreRow[]>([['', '']])

  // Submission state
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<RecordMatchResult | null>(null)

  // Fetch club members on mount or when active club changes
  useEffect(() => {
    if (!activeClub) {
      setPlayers([])
      setLoadingPlayers(false)
      return
    }

    async function fetchPlayers() {
      setLoadingPlayers(true)
      try {
        const members = await getMembers(activeClub!.club.id)
        setPlayers(members)
        // Set defaults
        if (members.length >= 2) {
          setTeamA1(members[0].user_id)
          setTeamB1(members[1].user_id)
        }
        if (members.length >= 3) setTeamA2(members[2].user_id)
        if (members.length >= 4) setTeamB2(members[3].user_id)
      } catch (err) {
        console.error('Error fetching club members:', err)
      }
      setLoadingPlayers(false)
    }
    fetchPlayers()
  }, [activeClub?.club.id])

  // Helper to find player by id
  const findPlayer = useCallback(
    (id: string) => players.find((p) => p.user_id === id),
    [players]
  )

  // Score helpers
  const setScore = (setIndex: number, side: number, value: string) => {
    const next = sets.map((s) => [...s] as ScoreRow)
    next[setIndex][side] = value.replace(/[^0-9]/g, '').slice(0, 2)
    setSets(next)
  }

  const addSet = () => {
    if (sets.length < 5) {
      setSets([...sets, ['', '']])
    }
  }

  const removeSet = (index: number) => {
    if (sets.length > 1) {
      setSets(sets.filter((_, i) => i !== index))
    }
  }

  const validSets = useMemo(
    () => sets.filter((s) => s[0] !== '' && s[1] !== ''),
    [sets]
  )

  const teamAWins = useMemo(
    () => validSets.filter((s) => +s[0] > +s[1]).length,
    [validSets]
  )

  const teamBWins = useMemo(
    () => validSets.filter((s) => +s[1] > +s[0]).length,
    [validSets]
  )

  const result = useMemo(() => {
    if (validSets.length === 0) return null
    if (teamAWins > teamBWins) return 'TEAM_A' as const
    if (teamBWins > teamAWins) return 'TEAM_B' as const
    return null
  }, [validSets.length, teamAWins, teamBWins])

  // Validation
  const validationError = useMemo(() => {
    if (!user?.id) return 'Chưa đăng nhập'

    const teamA = [teamA1]
    const teamB = [teamB1]

    if (type === 'doubles') {
      teamA.push(teamA2)
      teamB.push(teamB2)
    }

    const allIds = [...teamA, ...teamB]

    if (allIds.some((id) => !id)) return 'Vui lòng chọn đầy đủ người chơi'

    const uniqueIds = new Set(allIds)
    if (uniqueIds.size !== allIds.length) return 'Người chơi không được trùng nhau'

    if (validSets.length === 0) return 'Vui lòng nhập tỉ số ít nhất 1 set'

    for (const s of validSets) {
      if (+s[0] === +s[1]) return 'Tỉ số mỗi set không được hòa'
    }

    if (!result) return 'Chưa xác định được kết quả (hòa set)'

    if (!date) return 'Vui lòng chọn ngày'

    return null
  }, [user?.id, type, teamA1, teamA2, teamB1, teamB2, validSets, result, date])

  // Estimated ELO change
  const estimatedEloChange = useMemo(() => {
    if (!result) return 0

    const teamAPlayers = [findPlayer(teamA1)]
    const teamBPlayers = [findPlayer(teamB1)]
    if (type === 'doubles') {
      teamAPlayers.push(findPlayer(teamA2))
      teamBPlayers.push(findPlayer(teamB2))
    }

    const teamAAvg =
      teamAPlayers.reduce((sum, p) => sum + (p?.elo_rating ?? 1200), 0) / teamAPlayers.length
    const teamBAvg =
      teamBPlayers.reduce((sum, p) => sum + (p?.elo_rating ?? 1200), 0) / teamBPlayers.length

    const aWins = result === 'TEAM_A'
    const expected = 1 / (1 + Math.pow(10, (teamBAvg - teamAAvg) / 400))
    const score = aWins ? 1 : 0
    return Math.round(32 * (score - expected))
  }, [result, type, teamA1, teamA2, teamB1, teamB2, findPlayer])

  // Submit handler
  const handleSubmit = async () => {
    if (validationError || !user?.id || !result || !activeClub) return

    setSubmitting(true)
    setError(null)

    try {
      const teamAIds = type === 'doubles' ? [teamA1, teamA2] : [teamA1]
      const teamBIds = type === 'doubles' ? [teamB1, teamB2] : [teamB1]

      const setsData = validSets.map((s, i) => ({
        set_number: i + 1,
        team_a_score: +s[0],
        team_b_score: +s[1],
      }))

      const matchResult = await recordMatch({
        clubId: activeClub.club.id,
        mode: type === 'singles' ? 'SINGLES' : 'DOUBLES',
        team_a_player_ids: teamAIds,
        team_b_player_ids: teamBIds,
        winner_team: result,
        played_at: new Date(date).toISOString(),
        court: court || null,
        sets: setsData,
      })

      setSuccess(matchResult)
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'message' in err) {
        const pgErr = err as { message: string; code?: string }
        const msg = pgErr.message
        if (msg.includes('Singles match requires')) {
          setError('Trận đơn cần đúng 1 người mỗi đội')
        } else if (msg.includes('Doubles match requires')) {
          setError('Trận đôi cần đúng 2 người mỗi đội')
        } else if (msg.includes('All player IDs must be distinct')) {
          setError('Người chơi không được trùng nhau')
        } else if (msg.includes('not found')) {
          setError('Không tìm thấy người chơi')
        } else {
          setError(msg || 'Đã xảy ra lỗi. Vui lòng thử lại.')
        }
      } else {
        setError('Đã xảy ra lỗi. Vui lòng thử lại.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  // Reset form after success
  const handleReset = () => {
    setSets([['', '']])
    setCourt('')
    setSuccess(null)
    setError(null)
  }

  // Check if a player is already selected in another slot
  const isDuplicate = useCallback(
    (playerId: string, currentSlot: string) => {
      if (!playerId) return false
      const slots: Record<string, string> = { teamA1, teamA2, teamB1, teamB2 }
      return Object.entries(slots).some(
        ([slot, id]) => slot !== currentSlot && id === playerId
      )
    },
    [teamA1, teamA2, teamB1, teamB2]
  )

  // Player selector component — shows all players, marks duplicates
  const PlayerSelect = ({
    value,
    onChange,
    label,
    slot,
  }: {
    value: string
    onChange: (v: string) => void
    label: string
    slot: string
  }) => {
    const duplicate = isDuplicate(value, slot)

    return (
      <div>
        <label className="label">{label}</label>
        <select
          className="input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          style={duplicate ? { borderColor: 'var(--loss)' } : undefined}
        >
          <option value="">-- Chọn người chơi --</option>
          {players.map((p) => (
            <option key={p.user_id} value={p.user_id}>
              {p.full_name} ({p.elo_rating})
            </option>
          ))}
        </select>
        {duplicate && (
          <div style={{ fontSize: 12, color: 'var(--loss)', marginTop: 4 }}>
            Người chơi đã được chọn ở vị trí khác
          </div>
        )}
      </div>
    )
  }

  // Success view
  if (success) {
    return (
      <>
        <PageHeader title="Ghi nhận kết quả" sub="Trận đấu đã được gửi" />
        <div className="page-body" style={{ maxWidth: 760 }}>
          <div className="card" style={{ textAlign: 'center', padding: 32 }}>
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: 16,
                background: 'oklch(0.75 0.15 80)',
                color: 'white',
                display: 'grid',
                placeItems: 'center',
                margin: '0 auto 16px',
                fontSize: 28,
                fontWeight: 800,
              }}
            >
              <Icon name="history" size={32} />
            </div>
            <h2 style={{ marginBottom: 8 }}>Trận đấu đang chờ duyệt</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>
              Trận đấu đã được ghi nhận và đang chờ admin xác nhận.
              ELO sẽ được cập nhật sau khi admin duyệt.
            </p>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 16px',
                borderRadius: 10,
                background: 'oklch(0.75 0.15 80 / 0.12)',
                border: '1px solid oklch(0.75 0.15 80 / 0.25)',
                color: 'oklch(0.55 0.15 80)',
                fontWeight: 600,
                fontSize: 14,
                marginBottom: 20,
              }}
            >
              <Icon name="history" size={16} />
              Chờ duyệt
            </div>

            <br />
            <button className="btn primary" onClick={handleReset} style={{ marginTop: 16 }}>
              <Icon name="plus-circle" size={16} /> Ghi trận mới
            </button>
          </div>
        </div>
      </>
    )
  }

  // No active club
  if (!activeClub) {
    return (
      <>
        <PageHeader title="Ghi nhận kết quả" sub="Nhập kết quả trận đấu" />
        <div className="page-body" style={{ maxWidth: 760 }}>
          <NoClubPrompt />
        </div>
      </>
    )
  }

  if (loadingPlayers) {
    return (
      <>
        <PageHeader title="Ghi nhận kết quả" sub="Nhập kết quả trận đấu" />
        <div className="page-body" style={{ maxWidth: 760 }}>
          <div className="card" style={{ textAlign: 'center', padding: 40 }}>
            <p style={{ color: 'var(--text-muted)' }}>Đang tải danh sách người chơi...</p>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader title="Ghi nhận kết quả" sub="Nhập kết quả trận đấu" />
      <div className="page-body" style={{ maxWidth: 760 }}>
        <div className="card">
          {/* Match type segment */}
          <div className="field" style={{ marginBottom: 18 }}>
            <label className="label">Loại trận</label>
            <div className="seg" style={{ alignSelf: 'flex-start' }}>
              <button
                className={type === 'singles' ? 'active' : ''}
                onClick={() => setType('singles')}
              >
                Đơn (1v1)
              </button>
              <button
                className={type === 'doubles' ? 'active' : ''}
                onClick={() => setType('doubles')}
              >
                Đôi (2v2)
              </button>
            </div>
          </div>

          {/* Team selection */}
          <div className="grid-teams" style={{ marginBottom: 18 }}>
            {/* Team A */}
            <div className="team-panel">
              <div className="label team-panel-label">Đội A</div>
              <PlayerSelect value={teamA1} onChange={setTeamA1} label="Người chơi 1" slot="teamA1" />
              {teamA1 && findPlayer(teamA1) && (
                <div style={{ marginTop: 4 }}>
                  <TierBadge elo={findPlayer(teamA1)!.elo_rating} />
                </div>
              )}
              {type === 'doubles' && (
                <div style={{ marginTop: 8 }}>
                  <PlayerSelect value={teamA2} onChange={setTeamA2} label="Người chơi 2" slot="teamA2" />
                  {teamA2 && findPlayer(teamA2) && (
                    <div style={{ marginTop: 4 }}>
                      <TierBadge elo={findPlayer(teamA2)!.elo_rating} />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* VS divider */}
            <div
              style={{
                display: 'grid',
                placeItems: 'center',
                fontWeight: 800,
                color: 'var(--text-faint)',
                fontSize: 18,
                fontFamily: 'Bricolage Grotesque',
              }}
            >
              VS
            </div>

            {/* Team B */}
            <div
              style={{
                padding: 14,
                border: '1px solid var(--border)',
                borderRadius: 12,
                background: 'var(--surface-2)',
              }}
            >
              <div className="label">Đội B</div>
              <PlayerSelect value={teamB1} onChange={setTeamB1} label="Người chơi 1" slot="teamB1" />
              {teamB1 && findPlayer(teamB1) && (
                <div style={{ marginTop: 4 }}>
                  <TierBadge elo={findPlayer(teamB1)!.elo_rating} />
                </div>
              )}
              {type === 'doubles' && (
                <div style={{ marginTop: 8 }}>
                  <PlayerSelect value={teamB2} onChange={setTeamB2} label="Người chơi 2" slot="teamB2" />
                  {teamB2 && findPlayer(teamB2) && (
                    <div style={{ marginTop: 4 }}>
                      <TierBadge elo={findPlayer(teamB2)!.elo_rating} />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Score input — dynamic sets */}
          <div className="field" style={{ marginBottom: 18 }}>
            <label className="label">Tỉ số các set</label>
            <div className="stack" style={{ gap: 8 }}>
              {sets.map((s, i) => (
                <div
                  key={i}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '70px 1fr 24px 1fr auto',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: 'var(--text-muted)',
                    }}
                  >
                    Set {i + 1}
                  </div>
                  <input
                    className="input"
                    placeholder="11"
                    value={s[0]}
                    onChange={(e) => setScore(i, 0, e.target.value)}
                    style={{
                      textAlign: 'center',
                      fontFamily: 'Bricolage Grotesque',
                      fontSize: 18,
                      fontWeight: 600,
                    }}
                    aria-label={`Set ${i + 1} điểm đội A`}
                  />
                  <div
                    style={{
                      textAlign: 'center',
                      color: 'var(--text-faint)',
                      fontWeight: 700,
                    }}
                  >
                    :
                  </div>
                  <input
                    className="input"
                    placeholder="9"
                    value={s[1]}
                    onChange={(e) => setScore(i, 1, e.target.value)}
                    style={{
                      textAlign: 'center',
                      fontFamily: 'Bricolage Grotesque',
                      fontSize: 18,
                      fontWeight: 600,
                    }}
                    aria-label={`Set ${i + 1} điểm đội B`}
                  />
                  {sets.length > 1 && (
                    <button
                      className="btn"
                      onClick={() => removeSet(i)}
                      style={{
                        padding: '4px 8px',
                        minWidth: 'auto',
                        fontSize: 12,
                        color: 'var(--loss)',
                      }}
                      title="Xóa set"
                      aria-label={`Xóa set ${i + 1}`}
                    >
                      <Icon name="x" size={14} />
                    </button>
                  )}
                </div>
              ))}
              {sets.length < 5 && (
                <button
                  className="btn"
                  onClick={addSet}
                  style={{
                    alignSelf: 'flex-start',
                    fontSize: 13,
                    padding: '6px 14px',
                  }}
                >
                  <Icon name="plus-circle" size={14} /> Thêm set
                </button>
              )}
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-faint)',
                  marginTop: 4,
                }}
              >
                Tối thiểu 1 set, tối đa 5 set. Bỏ trống set không chơi.
              </div>
            </div>
          </div>

          {/* Court & Date */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, 1fr)',
              gap: 14,
              marginBottom: 18,
            }}
          >
            <div className="field">
              <label className="label">Sân</label>
              <input
                className="input"
                type="text"
                placeholder="VD: Sân 1, Sân CLB..."
                value={court}
                onChange={(e) => setCourt(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="label">Ngày</label>
              <input
                className="input"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
          </div>

          {/* Preview result */}
          {result && !validationError && (
            <div
              style={{
                padding: '14px 16px',
                borderRadius: 12,
                background:
                  result === 'TEAM_A'
                    ? 'oklch(0.62 0.16 150 / 0.10)'
                    : 'oklch(0.62 0.20 25 / 0.08)',
                border:
                  '1px solid ' +
                  (result === 'TEAM_A'
                    ? 'oklch(0.62 0.16 150 / 0.25)'
                    : 'oklch(0.62 0.20 25 / 0.20)'),
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                marginBottom: 14,
              }}
            >
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 11,
                  background: 'var(--accent)',
                  color: 'white',
                  display: 'grid',
                  placeItems: 'center',
                  fontWeight: 800,
                  fontSize: 14,
                  flexShrink: 0,
                }}
              >
                {result === 'TEAM_A' ? 'A' : 'B'}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700 }}>
                  Đội {result === 'TEAM_A' ? 'A' : 'B'} thắng {teamAWins}-{teamBWins}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  ELO dự kiến cho đội A:{' '}
                  {estimatedEloChange > 0 ? '+' : ''}
                  {estimatedEloChange} điểm
                </div>
              </div>
              <ScoreSets sets={validSets.map((s) => [+s[0], +s[1]])} />
            </div>
          )}

          {/* Error message */}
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

          {/* Actions */}
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button className="btn" onClick={handleReset} disabled={submitting}>
              Hủy
            </button>
            <button
              className="btn primary"
              disabled={!!validationError || submitting}
              onClick={handleSubmit}
            >
              {submitting ? (
                'Đang gửi...'
              ) : (
                <>
                  <Icon name="check" size={16} /> Gửi kết quả
                </>
              )}
            </button>
          </div>
        </div>

        {/* Hint */}
        <div
          style={{
            marginTop: 14,
            padding: 14,
            borderRadius: 12,
            background: 'var(--surface-2)',
            border: '1px dashed var(--border-strong)',
            fontSize: 13,
            color: 'var(--text-muted)',
            display: 'flex',
            gap: 10,
          }}
        >
          <Icon name="sparkle" size={16} />
          <div>
            <b style={{ color: 'var(--text)' }}>Lưu ý:</b> Trận đấu cần được admin xác nhận
            trước khi ELO được cập nhật. Bạn có thể tạo trận đấu cho bất kỳ thành viên nào.
          </div>
        </div>
      </div>
    </>
  )
}
