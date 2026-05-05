import { useState, useEffect } from 'react'
import { Icon } from './Icon'
import { createTransaction } from '../services/finance'
import { getMembers } from '../services/leaderboard'
import { handleSupabaseError } from '../lib/error-handler'
import type { Profile } from '../lib/database.types'

// ============ Types ============

interface AddTransactionModalProps {
  open: boolean
  onClose: () => void
  onSuccess?: () => void
}

type TxType = 'INCOME' | 'EXPENSE'

// ============ Category definitions ============

const INCOME_CATEGORIES = ['Hội phí', 'Mạnh thường quân', 'Khác']
const EXPENSE_CATEGORIES = ['Sân bãi', 'Dụng cụ', 'Nước uống', 'Khác']

const CATEGORY_COLORS: Record<string, string> = {
  'Hội phí': 'oklch(0.62 0.16 240)',
  'Mạnh thường quân': 'oklch(0.75 0.16 70)',
  'Sân bãi': 'oklch(0.62 0.16 150)',
  'Dụng cụ': 'oklch(0.62 0.20 25)',
  'Nước uống': 'oklch(0.78 0.13 220)',
  'Khác': 'oklch(0.55 0.02 145)',
}

// ============ Helpers ============

function getCategoriesForType(type: TxType): string[] {
  return type === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
}

function formatAmountInput(value: string): string {
  const num = value.replace(/\D/g, '')
  if (!num) return ''
  return new Intl.NumberFormat('vi-VN').format(+num)
}

function parseAmountInput(value: string): number {
  const num = value.replace(/\D/g, '')
  return num ? +num : 0
}

function getTodayISO(): string {
  const d = new Date()
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

// ============ Component ============

export function AddTransactionModal({ open, onClose, onSuccess }: AddTransactionModalProps) {
  const [type, setType] = useState<TxType>('EXPENSE')
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('Sân bãi')
  const [date, setDate] = useState(getTodayISO)
  const [paidBy, setPaidBy] = useState<string>('')
  const [members, setMembers] = useState<Profile[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      getMembers().then(setMembers).catch(() => {})
    }
  }, [open])

  if (!open) return null

  const categories = getCategoriesForType(type)
  const parsedAmount = parseAmountInput(amount)
  const isValid = parsedAmount > 0 && description.trim().length > 0 && date.length > 0

  function handleTypeChange(newType: TxType) {
    setType(newType)
    // Reset category to first available if current isn't in the new list
    const newCats = getCategoriesForType(newType)
    if (!newCats.includes(category)) {
      setCategory(newCats[0])
    }
    // Clear paid_by when switching to EXPENSE
    if (newType === 'EXPENSE') {
      setPaidBy('')
    }
  }

  function resetForm() {
    setType('EXPENSE')
    setAmount('')
    setDescription('')
    setCategory('Sân bãi')
    setDate(getTodayISO())
    setPaidBy('')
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
      await createTransaction({
        description: description.trim(),
        amount: parsedAmount,
        type,
        category,
        transaction_date: date,
        paid_by: paidBy || null,
      })

      resetForm()
      onSuccess?.()
      onClose()
    } catch (err: unknown) {
      const message =
        err && typeof err === 'object' && 'message' in err
          ? handleSupabaseError(err as Parameters<typeof handleSupabaseError>[0])
          : 'Đã xảy ra lỗi. Vui lòng thử lại.'
      setError(message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-backdrop" onClick={handleClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="modal-head">
          <div>
            <h3 style={{ fontSize: 18 }}>Thêm giao dịch mới</h3>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              Ghi nhận một khoản thu hoặc chi
            </div>
          </div>
          <button className="btn ghost icon" onClick={handleClose}>
            <Icon name="x" size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="modal-body">
          {/* Transaction type toggle */}
          <div className="field">
            <label className="label">Loại giao dịch</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                className={'btn' + (type === 'INCOME' ? ' primary' : '')}
                onClick={() => handleTypeChange('INCOME')}
                style={
                  type === 'INCOME'
                    ? { background: 'var(--win)', borderColor: 'var(--win)' }
                    : {}
                }
              >
                <Icon name="arrow-down" size={14} /> Thu
              </button>
              <button
                className={'btn' + (type === 'EXPENSE' ? ' primary' : '')}
                onClick={() => handleTypeChange('EXPENSE')}
                style={
                  type === 'EXPENSE'
                    ? { background: 'var(--loss)', borderColor: 'var(--loss)' }
                    : {}
                }
              >
                <Icon name="arrow-up" size={14} /> Chi
              </button>
            </div>
          </div>

          {/* Amount */}
          <div className="field">
            <label className="label">Số tiền</label>
            <div style={{ position: 'relative' }}>
              <input
                className="input"
                placeholder="0"
                value={formatAmountInput(amount)}
                onChange={(e) => setAmount(e.target.value)}
                style={{
                  fontFamily: 'Bricolage Grotesque',
                  fontSize: 24,
                  fontWeight: 600,
                  padding: '14px 16px',
                  paddingRight: 50,
                }}
              />
              <span
                style={{
                  position: 'absolute',
                  right: 16,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                  fontWeight: 600,
                }}
              >
                VNĐ
              </span>
            </div>
          </div>

          {/* Category chips */}
          <div className="field">
            <label className="label">Phân loại</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {categories.map((cat) => {
                const color = CATEGORY_COLORS[cat] ?? CATEGORY_COLORS['Khác']
                const isActive = category === cat
                return (
                  <button
                    key={cat}
                    onClick={() => setCategory(cat)}
                    className="chip"
                    style={{
                      cursor: 'default',
                      background: isActive ? color + '22' : 'var(--surface-2)',
                      color: isActive ? color : 'var(--text-muted)',
                      borderColor: isActive ? color + '55' : 'var(--border)',
                      padding: '6px 12px',
                      fontSize: 13,
                    }}
                  >
                    {cat}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Description */}
          <div className="field">
            <label className="label">Nội dung</label>
            <input
              className="input"
              placeholder="VD: Thuê sân Olympia tuần này"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {/* Paid by (only for INCOME) */}
          {type === 'INCOME' && (
            <div className="field">
              <label className="label">Người nộp tiền</label>
              <select
                className="input"
                value={paidBy}
                onChange={(e) => setPaidBy(e.target.value)}
              >
                <option value="">— Chọn thành viên —</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Date */}
          <div className="field">
            <label className="label">Ngày giao dịch</label>
            <input
              className="input"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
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
            {submitting ? 'Đang lưu...' : 'Lưu giao dịch'}
          </button>
        </div>
      </div>
    </div>
  )
}
