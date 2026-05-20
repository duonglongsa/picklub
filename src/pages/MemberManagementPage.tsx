import { useState, useEffect, useCallback } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { InviteMemberModal } from '../components/InviteMemberModal'
import { Icon } from '../components/Icon'
import { useClub } from '../contexts/ClubContext'
import { deleteClub } from '../services/clubs'
import {
  getClubMembers,
  getPendingRequests,
  approveRequest,
  rejectRequest,
  removeMember,
  changeMemberRole,
} from '../services/memberships'
import type { MemberWithProfile } from '../services/memberships'
import { handleClubError } from '../lib/error-handler'

export default function MemberManagementPage() {
  const { activeClub, isAdmin, refreshClubs } = useClub()
  const navigate = useNavigate()
  const [members, setMembers] = useState<MemberWithProfile[]>([])
  const [pending, setPending] = useState<MemberWithProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const clubId = activeClub?.club.id

  const loadData = useCallback(async () => {
    if (!clubId) return
    try {
      setLoading(true)
      setError(null)
      const [membersData, pendingData] = await Promise.all([
        getClubMembers(clubId),
        getPendingRequests(clubId),
      ])
      setMembers(membersData)
      setPending(pendingData)
    } catch (err: unknown) {
      const message =
        err && typeof err === 'object' && 'message' in err
          ? handleClubError(err as Parameters<typeof handleClubError>[0])
          : 'Đã xảy ra lỗi. Vui lòng thử lại.'
      setError(message)
    } finally {
      setLoading(false)
    }
  }, [clubId])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Redirect non-admins
  if (!isAdmin) {
    return <Navigate to="/" replace />
  }

  async function handleApprove(membershipId: string) {
    try {
      await approveRequest(membershipId)
      await loadData()
    } catch (err: unknown) {
      const message =
        err && typeof err === 'object' && 'message' in err
          ? handleClubError(err as Parameters<typeof handleClubError>[0])
          : 'Đã xảy ra lỗi. Vui lòng thử lại.'
      setError(message)
    }
  }

  async function handleReject(membershipId: string) {
    try {
      await rejectRequest(membershipId)
      await loadData()
    } catch (err: unknown) {
      const message =
        err && typeof err === 'object' && 'message' in err
          ? handleClubError(err as Parameters<typeof handleClubError>[0])
          : 'Đã xảy ra lỗi. Vui lòng thử lại.'
      setError(message)
    }
  }

  async function handleRemove(membershipId: string) {
    try {
      await removeMember(membershipId)
      await loadData()
    } catch (err: unknown) {
      const message =
        err && typeof err === 'object' && 'message' in err
          ? handleClubError(err as Parameters<typeof handleClubError>[0])
          : 'Đã xảy ra lỗi. Vui lòng thử lại.'
      setError(message)
    }
  }

  async function handleChangeRole(membershipId: string, newRole: 'MEMBER' | 'ADMIN') {
    try {
      await changeMemberRole(membershipId, newRole)
      await loadData()
    } catch (err: unknown) {
      const message =
        err && typeof err === 'object' && 'message' in err
          ? handleClubError(err as Parameters<typeof handleClubError>[0])
          : 'Đã xảy ra lỗi. Vui lòng thử lại.'
      setError(message)
    }
  }

  if (loading) {
    return (
      <>
        <PageHeader title="Quản lý thành viên" sub="Đang tải..." />
        <div className="page-body" style={{ textAlign: 'center', padding: '60px 28px' }}>
          <p style={{ color: 'var(--text-muted)' }}>Đang tải danh sách thành viên...</p>
        </div>
      </>
    )
  }

  if (error) {
    return (
      <>
        <PageHeader title="Quản lý thành viên" sub="Lỗi" />
        <div className="page-body" style={{ textAlign: 'center', padding: '60px 28px' }}>
          <p style={{ color: 'var(--loss)' }}>{error}</p>
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Quản lý thành viên"
        sub={`${members.length} thành viên`}
        actions={
          <button className="btn primary" onClick={() => setInviteOpen(true)}>
            <Icon name="plus-circle" size={16} /> Mời thành viên
          </button>
        }
      />
      <div className="page-body">
        {/* Pending Requests Section */}
        {pending.length > 0 && (
          <div className="card" style={{ marginBottom: 20 }}>
            <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
              <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>
                Yêu cầu chờ duyệt ({pending.length})
              </h3>
            </div>
            <div style={{ padding: '8px 0' }}>
              {pending.map((member) => (
                <div
                  key={member.membership_id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 16px',
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{member.full_name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{member.email}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      className="btn sm primary"
                      onClick={() => handleApprove(member.membership_id)}
                    >
                      Duyệt
                    </button>
                    <button
                      className="btn sm"
                      onClick={() => handleReject(member.membership_id)}
                    >
                      Từ chối
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Members Table */}
        <div className="card" style={{ padding: 0 }}>
          <div style={{ overflowX: 'auto' }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>Thành viên</th>
                  <th>Email</th>
                  <th>Vai trò</th>
                  <th style={{ textAlign: 'right' }}>ELO</th>
                  <th style={{ textAlign: 'center' }}>Hành động</th>
                </tr>
              </thead>
              <tbody>
                {members.map((member) => (
                  <tr key={member.membership_id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{member.full_name}</div>
                    </td>
                    <td>
                      <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                        {member.email}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`chip ${member.role === 'ADMIN' ? 'win' : ''}`}
                        style={{ fontSize: 11 }}
                      >
                        {member.role === 'ADMIN' ? 'Admin' : 'Member'}
                      </span>
                    </td>
                    <td className="tabular" style={{ textAlign: 'right', fontWeight: 700 }}>
                      {member.elo_rating}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
                        {member.role === 'MEMBER' ? (
                          <button
                            className="btn sm"
                            onClick={() => handleChangeRole(member.membership_id, 'ADMIN')}
                          >
                            Thăng cấp
                          </button>
                        ) : (
                          <button
                            className="btn sm"
                            onClick={() => handleChangeRole(member.membership_id, 'MEMBER')}
                          >
                            Hạ cấp
                          </button>
                        )}
                        <button
                          className="btn sm"
                          style={{ color: 'var(--loss)' }}
                          onClick={() => handleRemove(member.membership_id)}
                        >
                          Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Invite Member Modal */}
      <InviteMemberModal open={inviteOpen} onClose={() => setInviteOpen(false)} />

      {/* Danger Zone — Delete Club */}
      <div className="page-body" style={{ marginTop: 0 }}>
        <div
          className="card"
          style={{
            marginTop: 24,
            border: '1px solid oklch(0.62 0.20 25 / 0.3)',
            background: 'oklch(0.62 0.20 25 / 0.04)',
          }}
        >
          <div style={{ padding: '16px' }}>
            <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--loss)', margin: '0 0 6px' }}>
              Vùng nguy hiểm
            </h3>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '0 0 14px' }}>
              Xoá câu lạc bộ sẽ xoá tất cả thành viên. Hành động này không thể hoàn tác.
            </p>

            {!confirmDelete ? (
              <button
                className="btn sm"
                style={{ color: 'var(--loss)', borderColor: 'oklch(0.62 0.20 25 / 0.4)' }}
                onClick={() => setConfirmDelete(true)}
              >
                <Icon name="x" size={14} /> Xoá câu lạc bộ
              </button>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 13, color: 'var(--loss)', fontWeight: 600 }}>
                  Bạn chắc chắn muốn xoá "{activeClub?.club.name}"?
                </span>
                <button
                  className="btn sm"
                  style={{ background: 'var(--loss)', color: 'white', borderColor: 'var(--loss)' }}
                  disabled={deleting}
                  onClick={async () => {
                    if (!clubId) return
                    setDeleting(true)
                    try {
                      await deleteClub(clubId)
                      localStorage.removeItem('activeClubId')
                      await refreshClubs()
                      navigate('/', { replace: true })
                    } catch (err: unknown) {
                      const message =
                        err && typeof err === 'object' && 'message' in err
                          ? handleClubError(err as Parameters<typeof handleClubError>[0])
                          : 'Đã xảy ra lỗi. Vui lòng thử lại.'
                      setError(message)
                      setConfirmDelete(false)
                    } finally {
                      setDeleting(false)
                    }
                  }}
                >
                  {deleting ? 'Đang xoá...' : 'Xác nhận xoá'}
                </button>
                <button
                  className="btn sm"
                  onClick={() => setConfirmDelete(false)}
                  disabled={deleting}
                >
                  Huỷ
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
