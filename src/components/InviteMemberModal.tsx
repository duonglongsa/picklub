import { useState } from 'react'
import { Icon } from './Icon'
import { inviteMember } from '../services/memberships'
import { handleClubError } from '../lib/error-handler'
import { useClub } from '../contexts/ClubContext'

// ============ Types ============

interface InviteMemberModalProps {
  open: boolean
  onClose: () => void
}

// ============ Component ============

export function InviteMemberModal({ open, onClose }: InviteMemberModalProps) {
  const { activeClub } = useClub()
  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  if (!open) return null

  const trimmedEmail = email.trim()
  const isValid = trimmedEmail.length > 0 && trimmedEmail.includes('@')

  function resetForm() {
    setEmail('')
    setError(null)
    setSuccess(false)
  }

  function handleClose() {
    resetForm()
    onClose()
  }

  async function handleSubmit() {
    if (!isValid || submitting || !activeClub) return

    setSubmitting(true)
    setError(null)
    setSuccess(false)

    try {
      await inviteMember(activeClub.club.id, trimmedEmail)
      setSuccess(true)
    } catch (err: unknown) {
      const message =
        err && typeof err === 'object' && 'message' in err
          ? handleClubError(err as Parameters<typeof handleClubError>[0])
          : 'Đã xảy ra lỗi. Vui lòng thử lại.'
      setError(message)
    } finally {
      setSubmitting(false)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && isValid && !submitting) {
      handleSubmit()
    }
  }

  return (
    <div className="modal-backdrop" onClick={handleClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-head">
          <div>
            <h3 style={{ fontSize: 18 }}>Mời thành viên</h3>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              Gửi lời mời gia nhập câu lạc bộ qua email
            </div>
          </div>
          <button className="btn ghost icon" onClick={handleClose}>
            <Icon name="x" size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="modal-body">
          {success ? (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 9,
                background: 'oklch(0.62 0.20 145 / 0.10)',
                color: 'var(--win)',
                fontSize: 13,
                fontWeight: 500,
              }}
            >
              Đã gửi lời mời thành công đến {trimmedEmail}
            </div>
          ) : (
            <>
              {/* Email input */}
              <div className="field">
                <label className="label">Email người dùng</label>
                <input
                  className="input"
                  type="email"
                  placeholder="VD: nguyen@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onKeyDown={handleKeyDown}
                  autoFocus
                />
              </div>

              {/* Error message */}
              {error && (
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: 9,
                    background: 'oklch(0.62 0.20 25 / 0.10)',
                    color: 'var(--loss)',
                    fontSize: 13,
                    fontWeight: 500,
                  }}
                >
                  {error}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="modal-foot">
          <button className="btn" onClick={handleClose} disabled={submitting}>
            {success ? 'Đóng' : 'Hủy'}
          </button>
          {!success && (
            <button
              className="btn primary"
              onClick={handleSubmit}
              disabled={!isValid || submitting}
            >
              {submitting ? 'Đang gửi...' : 'Gửi lời mời'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
