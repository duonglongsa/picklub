import { useState } from 'react'
import { Icon } from './Icon'
import { createClub } from '../services/clubs'
import { handleClubError } from '../lib/error-handler'
import { useClub } from '../contexts/ClubContext'

// ============ Types ============

interface CreateClubModalProps {
  open: boolean
  onClose: () => void
}

// ============ Component ============

export function CreateClubModal({ open, onClose }: CreateClubModalProps) {
  const { refreshClubs, setActiveClub } = useClub()
  const [name, setName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!open) return null

  const trimmedName = name.trim()
  const isValid = trimmedName.length >= 1 && trimmedName.length <= 100

  function resetForm() {
    setName('')
    setError(null)
  }

  function handleClose() {
    resetForm()
    onClose()
  }

  async function handleSubmit() {
    if (!isValid || submitting) return

    setSubmitting(true)
    setError(null)

    try {
      const club = await createClub({ name: trimmedName })
      await refreshClubs()
      setActiveClub(club.id)
      resetForm()
      onClose()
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
            <h3 style={{ fontSize: 18 }}>Tạo câu lạc bộ mới</h3>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              Tạo một câu lạc bộ Pickleball mới và trở thành quản trị viên
            </div>
          </div>
          <button className="btn ghost icon" onClick={handleClose}>
            <Icon name="x" size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="modal-body">
          {/* Club name */}
          <div className="field">
            <label className="label">Tên câu lạc bộ</label>
            <input
              className="input"
              placeholder="VD: Pickleball Thủ Đức"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={handleKeyDown}
              maxLength={100}
              autoFocus
            />
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
              {trimmedName.length}/100 ký tự
            </div>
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
        </div>

        {/* Footer */}
        <div className="modal-foot">
          <button className="btn" onClick={handleClose} disabled={submitting}>
            Hủy
          </button>
          <button
            className="btn primary"
            onClick={handleSubmit}
            disabled={!isValid || submitting}
          >
            {submitting ? 'Đang tạo...' : 'Tạo câu lạc bộ'}
          </button>
        </div>
      </div>
    </div>
  )
}
