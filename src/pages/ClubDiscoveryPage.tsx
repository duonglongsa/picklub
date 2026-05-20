import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { Icon } from '../components/Icon'
import { useAuth } from '../contexts/AuthContext'
import { useClub } from '../contexts/ClubContext'
import { discoverClubs } from '../services/clubs'
import { requestJoin, acceptInvitation, declineInvitation } from '../services/memberships'
import { supabase } from '../lib/supabase'
import type { ClubWithMemberCount } from '../services/clubs'
import type { MembershipStatus } from '../lib/database.types'

interface UserMembershipMap {
  [clubId: string]: { status: MembershipStatus; membershipId: string }
}

interface InvitationInfo {
  membershipId: string
  clubId: string
  clubName: string
}

export default function ClubDiscoveryPage() {
  const { user } = useAuth()
  const { clubs: userClubs, refreshClubs, setActiveClub } = useClub()
  const navigate = useNavigate()

  const [clubs, setClubs] = useState<ClubWithMemberCount[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [membershipMap, setMembershipMap] = useState<UserMembershipMap>({})
  const [invitations, setInvitations] = useState<InvitationInfo[]>([])
  const [joiningClubId, setJoiningClubId] = useState<string | null>(null)
  const [processingInvite, setProcessingInvite] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        setLoading(true)
        setError(null)

        const [clubList, memberships] = await Promise.all([
          discoverClubs(),
          fetchUserMemberships(),
        ])

        if (!cancelled) {
          setClubs(clubList)
          setMembershipMap(memberships.map)
          setInvitations(memberships.invitations)
        }
      } catch {
        if (!cancelled) {
          setError('Không thể tải danh sách câu lạc bộ. Vui lòng thử lại.')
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
  }, [user, userClubs])

  async function fetchUserMemberships(): Promise<{ map: UserMembershipMap; invitations: InvitationInfo[] }> {
    if (!user) return { map: {}, invitations: [] }

    const { data, error: fetchError } = await supabase
      .from('memberships')
      .select('id, club_id, status, clubs(name)')
      .eq('user_id', user.id)

    if (fetchError || !data) return { map: {}, invitations: [] }

    const map: UserMembershipMap = {}
    const invites: InvitationInfo[] = []

    for (const row of data) {
      map[row.club_id] = { status: row.status as MembershipStatus, membershipId: row.id }
      if (row.status === 'INVITED') {
        const clubData = row.clubs as unknown as { name: string } | null
        invites.push({
          membershipId: row.id,
          clubId: row.club_id,
          clubName: clubData?.name ?? 'Câu lạc bộ',
        })
      }
    }

    return { map, invitations: invites }
  }

  async function handleJoin(clubId: string) {
    setJoiningClubId(clubId)
    setSuccessMessage(null)

    try {
      await requestJoin(clubId)
      setMembershipMap((prev) => ({ ...prev, [clubId]: { status: 'PENDING', membershipId: '' } }))
      setSuccessMessage('Yêu cầu gia nhập đã được gửi thành công!')
    } catch (err: unknown) {
      const message =
        err instanceof Error && err.message.includes('duplicate')
          ? 'Bạn đã là thành viên hoặc đang chờ duyệt'
          : 'Không thể gửi yêu cầu. Vui lòng thử lại.'
      setError(message)
    } finally {
      setJoiningClubId(null)
    }
  }

  async function handleAcceptInvite(membershipId: string, clubId: string) {
    setProcessingInvite(membershipId)
    try {
      await acceptInvitation(membershipId)
      setInvitations((prev) => prev.filter((i) => i.membershipId !== membershipId))
      setMembershipMap((prev) => ({ ...prev, [clubId]: { status: 'ACTIVE', membershipId } }))
      await refreshClubs()
      setSuccessMessage('Đã chấp nhận lời mời thành công!')
    } catch {
      setError('Không thể chấp nhận lời mời. Vui lòng thử lại.')
    } finally {
      setProcessingInvite(null)
    }
  }

  async function handleDeclineInvite(membershipId: string, clubId: string) {
    setProcessingInvite(membershipId)
    try {
      await declineInvitation(membershipId)
      setInvitations((prev) => prev.filter((i) => i.membershipId !== membershipId))
      setMembershipMap((prev) => {
        const next = { ...prev }
        delete next[clubId]
        return next
      })
    } catch {
      setError('Không thể từ chối lời mời. Vui lòng thử lại.')
    } finally {
      setProcessingInvite(null)
    }
  }

  function getStatusLabel(clubId: string): { label: string; disabled: boolean } {
    const entry = membershipMap[clubId]
    if (!entry) return { label: 'Tham gia', disabled: false }
    switch (entry.status) {
      case 'ACTIVE':
        return { label: 'Đã tham gia', disabled: true }
      case 'PENDING':
        return { label: 'Đang chờ', disabled: true }
      case 'INVITED':
        return { label: 'Đã được mời', disabled: true }
      default:
        return { label: 'Tham gia', disabled: false }
    }
  }

  if (loading) {
    return (
      <>
        <PageHeader title="Khám phá câu lạc bộ" sub="Đang tải..." />
        <div className="page-body" style={{ textAlign: 'center', padding: '60px 28px' }}>
          <p style={{ color: 'var(--text-muted)' }}>Đang tải danh sách câu lạc bộ...</p>
        </div>
      </>
    )
  }

  if (error && clubs.length === 0) {
    return (
      <>
        <PageHeader title="Khám phá câu lạc bộ" sub="Lỗi" />
        <div className="page-body" style={{ textAlign: 'center', padding: '60px 28px' }}>
          <p style={{ color: 'var(--loss)' }}>{error}</p>
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Khám phá câu lạc bộ"
        sub={`${clubs.length} câu lạc bộ`}
        actions={
          <button className="btn primary" onClick={() => navigate('/clubs/create')}>
            <Icon name="plus-circle" size={16} /> Tạo CLB
          </button>
        }
      />
      <div className="page-body">
        {successMessage && (
          <div
            className="card"
            style={{
              marginBottom: 16,
              padding: '12px 16px',
              background: 'var(--win-bg, var(--surface-alt))',
              borderLeft: '4px solid var(--win)',
            }}
          >
            <p style={{ margin: 0, color: 'var(--win)' }}>{successMessage}</p>
          </div>
        )}

        {error && (
          <div
            className="card"
            style={{
              marginBottom: 16,
              padding: '12px 16px',
              borderLeft: '4px solid var(--loss)',
            }}
          >
            <p style={{ margin: 0, color: 'var(--loss)' }}>{error}</p>
          </div>
        )}

        {/* Pending Invitations */}
        {invitations.length > 0 && (
          <div className="card" style={{ marginBottom: 20 }}>
            <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
              <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>
                <Icon name="bell" size={16} /> Lời mời gia nhập ({invitations.length})
              </h3>
            </div>
            <div style={{ padding: '8px 0' }}>
              {invitations.map((invite) => (
                <div
                  key={invite.membershipId}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 16px',
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{invite.clubName}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      Bạn được mời tham gia câu lạc bộ này
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      className="btn sm primary"
                      disabled={processingInvite === invite.membershipId}
                      onClick={() => handleAcceptInvite(invite.membershipId, invite.clubId)}
                    >
                      {processingInvite === invite.membershipId ? '...' : 'Chấp nhận'}
                    </button>
                    <button
                      className="btn sm"
                      disabled={processingInvite === invite.membershipId}
                      onClick={() => handleDeclineInvite(invite.membershipId, invite.clubId)}
                    >
                      Từ chối
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {clubs.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '40px 28px' }}>
            <p style={{ color: 'var(--text-muted)', marginBottom: 16 }}>
              Chưa có câu lạc bộ nào. Hãy tạo câu lạc bộ đầu tiên!
            </p>
            <button className="btn primary" onClick={() => navigate('/clubs/create')}>
              <Icon name="plus-circle" size={16} /> Tạo câu lạc bộ
            </button>
          </div>
        ) : (
          <div className="card" style={{ padding: 0 }}>
            <div style={{ overflowX: 'auto' }}>
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Câu lạc bộ</th>
                    <th style={{ textAlign: 'center' }}>Thành viên</th>
                    <th style={{ textAlign: 'right' }}>Hành động</th>
                  </tr>
                </thead>
                <tbody>
                  {clubs.map((club) => {
                    const { label, disabled } = getStatusLabel(club.id)
                    const isJoining = joiningClubId === club.id
                    const isMember = membershipMap[club.id]?.status === 'ACTIVE'

                    return (
                      <tr key={club.id}>
                        <td>
                          {isMember ? (
                            <button
                              type="button"
                              style={{
                                fontWeight: 600,
                                background: 'none',
                                border: 'none',
                                padding: 0,
                                color: 'var(--primary)',
                                cursor: 'pointer',
                                fontSize: 'inherit',
                                textAlign: 'left',
                              }}
                              onClick={() => {
                                setActiveClub(club.id)
                                navigate('/leaderboard')
                              }}
                              title="Xem bảng xếp hạng CLB"
                            >
                              {club.name}
                            </button>
                          ) : (
                            <div style={{ fontWeight: 600 }}>{club.name}</div>
                          )}
                        </td>
                        <td style={{ textAlign: 'center' }} className="tabular">
                          {club.member_count} thành viên
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            className={`btn sm ${!disabled ? 'primary' : ''}`}
                            disabled={disabled || isJoining}
                            onClick={() => !disabled && handleJoin(club.id)}
                          >
                            {isJoining ? 'Đang gửi...' : label}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
