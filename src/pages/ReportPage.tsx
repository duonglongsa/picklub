import { useState, useEffect, useCallback, useMemo } from 'react'
import { PageHeader } from '../components/PageHeader'
import { Icon } from '../components/Icon'
import { AddTransactionModal } from '../components/AddTransactionModal'
import { NoClubPrompt } from '../components/NoClubPrompt'
import { getTransactions, getMonthlyDues, updateMonthlyDueStatus, createTransaction, deleteTransaction } from '../services/finance'
import { getMembers } from '../services/leaderboard'
import { parseDescription } from '../utils/descriptionParser'
import { fmtVND, fmtDate } from '../utils/formatters'
import { useAuth } from '../contexts/AuthContext'
import { useClub } from '../contexts/ClubContext'
import type { Transaction, DuesStatus, MonthlyDue } from '../lib/database.types'
import type { MemberWithProfile } from '../services/memberships'

// ============ Constants ============

const ITEMS_PER_PAGE = 10

const PERIOD_OPTIONS = [
  { key: 'week', label: 'Tuần' },
  { key: 'month', label: 'Tháng' },
  { key: 'quarter', label: 'Quý' },
  { key: 'year', label: 'Năm' },
  { key: 'custom', label: 'Tùy chọn' },
] as const

type PeriodKey = (typeof PERIOD_OPTIONS)[number]['key']

const CATEGORIES = [
  'Hội phí',
  'Mạnh thường quân',
  'Sân bãi',
  'Dụng cụ',
  'Nước uống',
  'Khác',
]

const CATEGORY_COLORS: Record<string, string> = {
  'Hội phí': 'oklch(0.62 0.16 240)',
  'Mạnh thường quân': 'oklch(0.75 0.16 70)',
  'Sân bãi': 'oklch(0.62 0.16 150)',
  'Dụng cụ': 'oklch(0.62 0.20 25)',
  'Nước uống': 'oklch(0.78 0.13 220)',
  'Khác': 'oklch(0.55 0.02 145)',
}

function getCategoryColor(category: string | null): string {
  if (!category) return CATEGORY_COLORS['Khác']
  return CATEGORY_COLORS[category] ?? CATEGORY_COLORS['Khác']
}

// ============ Date range helpers ============

function getDateRange(period: PeriodKey): { from?: string; to?: string } {
  const now = new Date()
  const to = now.toISOString().slice(0, 10)

  switch (period) {
    case 'week': {
      const from = new Date(now)
      from.setDate(from.getDate() - 7)
      return { from: from.toISOString().slice(0, 10), to }
    }
    case 'month': {
      const from = new Date(now.getFullYear(), now.getMonth(), 1)
      return { from: from.toISOString().slice(0, 10), to }
    }
    case 'quarter': {
      const qMonth = Math.floor(now.getMonth() / 3) * 3
      const from = new Date(now.getFullYear(), qMonth, 1)
      return { from: from.toISOString().slice(0, 10), to }
    }
    case 'year': {
      const from = new Date(now.getFullYear(), 0, 1)
      return { from: from.toISOString().slice(0, 10), to }
    }
    case 'custom':
    default:
      return {}
  }
}

// ============ Report Page Tabs ============

type ReportTab = 'report' | 'dues' | 'contributions'

// ============ Dues Matrix Types ============

const DUES_STATUS_DISPLAY: Record<DuesStatus, { label: string; color: string }> = {
  paid: { label: '✓', color: 'var(--win)' },
  unpaid: { label: '✗', color: 'var(--loss)' },
  exempt: { label: '—', color: 'var(--text-muted)' },
}

const DUES_CYCLE: DuesStatus[] = ['unpaid', 'paid', 'exempt']

// Club start month
const CLUB_START_YEAR = 2026
const CLUB_START_MONTH = 3 // March

function getMonthString(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  return `${y}-${m}-01`
}

/** Generate all months from club start to 12 months into the future */
function getAllAvailableMonths(): string[] {
  const result: string[] = []
  const now = new Date()
  const end = new Date(now.getFullYear(), now.getMonth() + 12, 1)
  const d = new Date(CLUB_START_YEAR, CLUB_START_MONTH - 1, 1)
  while (d <= end) {
    result.push(getMonthString(d))
    d.setMonth(d.getMonth() + 1)
  }
  return result
}

function formatMonthOption(month: string): string {
  const [year, m] = month.split('-')
  return `Tháng ${parseInt(m)}/${year}`
}

function formatMonthShort(month: string): string {
  const [year, m] = month.split('-')
  return `T${parseInt(m)}/${year.slice(2)}`
}

// ============ MonthlyDuesView Component ============

function MonthlyDuesView({ members, isAdmin, clubId }: { members: MemberWithProfile[]; isAdmin: boolean; clubId: string }) {
  const allAvailableMonths = useMemo(() => getAllAvailableMonths(), [])

  // Default: show current month only
  const [startMonth, setStartMonth] = useState(() => {
    const now = new Date()
    const currentMonth = getMonthString(now)
    if (allAvailableMonths.includes(currentMonth)) return currentMonth
    return allAvailableMonths[allAvailableMonths.length - 1] ?? ''
  })
  const [endMonth, setEndMonth] = useState(() => {
    const now = new Date()
    const currentMonth = getMonthString(now)
    if (allAvailableMonths.includes(currentMonth)) return currentMonth
    return allAvailableMonths[allAvailableMonths.length - 1] ?? ''
  })
  const [dues, setDues] = useState<MonthlyDue[]>([])
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')

  // Filtered months based on selection
  const months = useMemo(() => {
    return allAvailableMonths.filter(m => m >= startMonth && m <= endMonth)
  }, [allAvailableMonths, startMonth, endMonth])

  const loadDues = useCallback(async () => {
    if (months.length === 0 || !clubId) {
      setDues([])
      setLoading(false)
      return
    }
    try {
      setLoading(true)
      const allDues = await Promise.all(months.map(m => getMonthlyDues(clubId, m)))
      setDues(allDues.flat())
    } catch {
      // silently fail
    } finally {
      setLoading(false)
    }
  }, [months, clubId])

  useEffect(() => {
    loadDues()
  }, [loadDues])

  const filteredMembers = useMemo(() => {
    if (!searchTerm.trim()) return members
    const term = searchTerm.toLowerCase()
    return members.filter(m => m.full_name.toLowerCase().includes(term))
  }, [members, searchTerm])

  // Dues payment confirmation modal state
  const [duesModal, setDuesModal] = useState<{
    mode: 'mark-paid' | 'unmark-paid'
    userId: string
    month: string
    memberName: string
    nextStatus?: DuesStatus
    linkedTransactionId?: string | null
    linkedTransactionDesc?: string
  } | null>(null)
  const [duesModalSubmitting, setDuesModalSubmitting] = useState(false)
  const [duesModalError, setDuesModalError] = useState<string | null>(null)

  const getDuesModalDescription = (memberName: string, month: string): string => {
    const [year, m] = month.split('-')
    return `${memberName} đóng quỹ tháng ${parseInt(m)}/${year}`
  }

  const handleToggleStatus = async (userId: string, month: string) => {
    if (!isAdmin) return

    const currentDue = dues.find(d => d.user_id === userId && d.month === month)
    const currentStatus: DuesStatus = currentDue?.status ?? 'unpaid'
    const currentIndex = DUES_CYCLE.indexOf(currentStatus)
    const nextStatus = DUES_CYCLE[(currentIndex + 1) % DUES_CYCLE.length]

    const member = members.find(m => m.user_id === userId)
    const memberName = member?.full_name ?? 'Thành viên'

    // If transitioning to "paid", show payment confirmation modal
    if (nextStatus === 'paid') {
      setDuesModal({ mode: 'mark-paid', userId, month, memberName })
      setDuesModalError(null)
      return
    }

    // If transitioning FROM "paid" and has linked transaction, show warning
    if (currentStatus === 'paid' && currentDue?.transaction_id) {
      setDuesModal({
        mode: 'unmark-paid',
        userId,
        month,
        memberName,
        nextStatus,
        linkedTransactionId: currentDue.transaction_id,
        linkedTransactionDesc: getDuesModalDescription(memberName, month),
      })
      setDuesModalError(null)
      return
    }

    // Otherwise, toggle directly
    const key = `${userId}-${month}`
    setUpdating(key)

    try {
      const updated = await updateMonthlyDueStatus(clubId, userId, month, nextStatus, null)
      setDues(prev => {
        const filtered = prev.filter(d => !(d.user_id === userId && d.month === month))
        return [...filtered, updated]
      })
    } catch {
      // ignore
    } finally {
      setUpdating(null)
    }
  }

  /** Tạo giao dịch hội phí + đánh dấu paid */
  const handleDuesCreateTransaction = async () => {
    if (!duesModal || duesModal.mode !== 'mark-paid') return
    setDuesModalSubmitting(true)
    setDuesModalError(null)

    const { userId, month, memberName } = duesModal
    const key = `${userId}-${month}`

    try {
      // Create the transaction
      const tx = await createTransaction({
        description: getDuesModalDescription(memberName, month),
        amount: 400000, // Default dues amount — admin can edit later
        type: 'INCOME',
        category: 'Hội phí',
        transaction_date: new Date().toISOString().slice(0, 10),
        paid_by: userId,
        clubId,
      })

      // Mark as paid with linked transaction
      setUpdating(key)
      const updated = await updateMonthlyDueStatus(clubId, userId, month, 'paid', tx.id)
      setDues(prev => {
        const filtered = prev.filter(d => !(d.user_id === userId && d.month === month))
        return [...filtered, updated]
      })

      setDuesModal(null)
    } catch {
      setDuesModalError('Không thể tạo giao dịch. Vui lòng thử lại.')
    } finally {
      setDuesModalSubmitting(false)
      setUpdating(null)
    }
  }

  /** Xác nhận đã tạo thủ công — chỉ đánh dấu paid (không gắn transaction) */
  const handleDuesConfirmManual = async () => {
    if (!duesModal || duesModal.mode !== 'mark-paid') return
    setDuesModalSubmitting(true)
    setDuesModalError(null)

    const { userId, month } = duesModal
    const key = `${userId}-${month}`

    try {
      setUpdating(key)
      const updated = await updateMonthlyDueStatus(clubId, userId, month, 'paid')
      setDues(prev => {
        const filtered = prev.filter(d => !(d.user_id === userId && d.month === month))
        return [...filtered, updated]
      })

      setDuesModal(null)
    } catch {
      setDuesModalError('Không thể cập nhật trạng thái. Vui lòng thử lại.')
    } finally {
      setDuesModalSubmitting(false)
      setUpdating(null)
    }
  }

  /** Hủy trạng thái paid + giữ giao dịch */
  const handleUnmarkKeepTransaction = async () => {
    if (!duesModal || duesModal.mode !== 'unmark-paid') return
    setDuesModalSubmitting(true)
    setDuesModalError(null)

    const { userId, month, nextStatus } = duesModal
    const key = `${userId}-${month}`

    try {
      setUpdating(key)
      const updated = await updateMonthlyDueStatus(clubId, userId, month, nextStatus!, null)
      setDues(prev => {
        const filtered = prev.filter(d => !(d.user_id === userId && d.month === month))
        return [...filtered, updated]
      })

      setDuesModal(null)
    } catch {
      setDuesModalError('Không thể cập nhật trạng thái. Vui lòng thử lại.')
    } finally {
      setDuesModalSubmitting(false)
      setUpdating(null)
    }
  }

  /** Hủy trạng thái paid + xóa giao dịch */
  const handleUnmarkDeleteTransaction = async () => {
    if (!duesModal || duesModal.mode !== 'unmark-paid' || !duesModal.linkedTransactionId) return
    setDuesModalSubmitting(true)
    setDuesModalError(null)

    const { userId, month, nextStatus, linkedTransactionId } = duesModal
    const key = `${userId}-${month}`

    try {
      // Delete the linked transaction
      await deleteTransaction(linkedTransactionId)

      // Update dues status
      setUpdating(key)
      const updated = await updateMonthlyDueStatus(clubId, userId, month, nextStatus!, null)
      setDues(prev => {
        const filtered = prev.filter(d => !(d.user_id === userId && d.month === month))
        return [...filtered, updated]
      })

      setDuesModal(null)
    } catch {
      setDuesModalError('Không thể xóa giao dịch. Vui lòng thử lại.')
    } finally {
      setDuesModalSubmitting(false)
      setUpdating(null)
    }
  }

  // Summary per month
  const summary = useMemo(() => {
    const result: Record<string, { paid: number; unpaid: number; exempt: number }> = {}
    for (const month of months) {
      let paid = 0, unpaid = 0, exempt = 0
      for (const member of filteredMembers) {
        const due = dues.find(d => d.user_id === member.user_id && d.month === month)
        const status = due?.status ?? 'unpaid'
        if (status === 'paid') paid++
        else if (status === 'exempt') exempt++
        else unpaid++
      }
      result[month] = { paid, unpaid, exempt }
    }
    return result
  }, [months, filteredMembers, dues])

  return (
    <div>
      {/* Filters */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 16, alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 180px', maxWidth: 280 }}>
          <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none', display: 'flex' }}>
            <Icon name="search" size={14} />
          </span>
          <input
            type="text"
            placeholder="Tìm thành viên..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="input"
            style={{ paddingLeft: 32 }}
          />
        </div>
        <select
          value={startMonth}
          onChange={e => {
            setStartMonth(e.target.value)
            if (e.target.value > endMonth) setEndMonth(e.target.value)
          }}
          className="input"
          style={{ flex: '0 1 auto', width: 'auto', minWidth: 150 }}
        >
          {allAvailableMonths.map(m => <option key={m} value={m}>{formatMonthOption(m)}</option>)}
        </select>
        <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>đến</span>
        <select
          value={endMonth}
          onChange={e => {
            setEndMonth(e.target.value)
            if (e.target.value < startMonth) setStartMonth(e.target.value)
          }}
          className="input"
          style={{ flex: '0 1 auto', width: 'auto', minWidth: 150 }}
        >
          {allAvailableMonths.map(m => <option key={m} value={m}>{formatMonthOption(m)}</option>)}
        </select>
      </div>

      {/* Legend */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginBottom: 12, fontSize: 12, color: 'var(--text-muted)', alignItems: 'center' }}>
        <span><span style={{ color: 'var(--win)', fontWeight: 700 }}>✓</span> Đã đóng</span>
        <span><span style={{ color: 'var(--loss)', fontWeight: 700 }}>✗</span> Chưa đóng</span>
        <span><span style={{ color: 'var(--text-muted)', fontWeight: 700 }}>—</span> Không tham gia</span>
        {isAdmin && (
          <span style={{ marginLeft: 'auto', fontStyle: 'italic' }}>
            Nhấn để thay đổi trạng thái
          </span>
        )}
      </div>

      {loading ? (
        <div className="card" style={{ padding: 20 }}>
          <p style={{ color: 'var(--text-muted)' }}>Đang tải dữ liệu quỹ tháng...</p>
        </div>
      ) : months.length === 0 ? (
        <div className="card" style={{ padding: 20 }}>
          <p style={{ color: 'var(--text-muted)' }}>Vui lòng chọn khoảng thời gian hợp lệ.</p>
        </div>
      ) : (
        /* Matrix table — scrollable horizontally */
        <div className="card" style={{ overflowX: 'auto', padding: 0 }}>
          <table className="tbl">
            <thead>
              <tr>
                <th style={{ position: 'sticky', left: 0, background: 'var(--surface)', zIndex: 2, minWidth: 140 }}>Thành viên</th>
                {months.map(month => (
                  <th key={month} style={{ textAlign: 'center', whiteSpace: 'nowrap', minWidth: 70 }}>{formatMonthShort(month)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredMembers.map(member => (
                <tr key={member.user_id}>
                  <td style={{ position: 'sticky', left: 0, background: 'var(--surface)', fontWeight: 500, whiteSpace: 'nowrap', zIndex: 1 }}>
                    {member.full_name}
                  </td>
                  {months.map(month => {
                    const due = dues.find(d => d.user_id === member.user_id && d.month === month)
                    const status: DuesStatus = due?.status ?? 'unpaid'
                    const display = DUES_STATUS_DISPLAY[status]
                    const key = `${member.user_id}-${month}`
                    const isUpdating = updating === key

                    return (
                      <td key={month} style={{ textAlign: 'center' }}>
                        {isAdmin ? (
                          <button
                            className="btn ghost sm"
                            onClick={() => handleToggleStatus(member.user_id, month)}
                            disabled={isUpdating}
                            style={{
                              fontSize: 18,
                              fontWeight: 700,
                              color: display.color,
                              minWidth: 36,
                              opacity: isUpdating ? 0.5 : 1,
                            }}
                          >
                            {display.label}
                          </button>
                        ) : (
                          <span style={{ fontSize: 18, fontWeight: 700, color: display.color }}>
                            {display.label}
                          </span>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
              {filteredMembers.length === 0 && (
                <tr>
                  <td colSpan={months.length + 1} style={{ textAlign: 'center', color: 'var(--text-faint)' }}>
                    Không tìm thấy thành viên
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr>
                <td style={{ position: 'sticky', left: 0, background: 'var(--surface)', fontWeight: 600, zIndex: 1 }}>Tổng kết</td>
                {months.map(month => {
                  const s = summary[month]
                  return (
                    <td key={month} style={{ textAlign: 'center', fontSize: 12 }}>
                      <div style={{ color: 'var(--win)' }}>{s.paid} ✓</div>
                      <div style={{ color: 'var(--loss)' }}>{s.unpaid} ✗</div>
                      {s.exempt > 0 && <div style={{ color: 'var(--text-muted)' }}>{s.exempt} —</div>}
                    </td>
                  )
                })}
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {/* Dues payment confirmation modal */}
      {duesModal && duesModal.mode === 'mark-paid' && (
        <div className="modal-backdrop" onClick={() => !duesModalSubmitting && setDuesModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div className="modal-head">
              <div>
                <h3 style={{ fontSize: 18 }}>Xác nhận đóng quỹ</h3>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  {duesModal.memberName} · {formatMonthOption(duesModal.month)}
                </div>
              </div>
              <button className="btn ghost icon" onClick={() => !duesModalSubmitting && setDuesModal(null)}>
                <Icon name="x" size={16} />
              </button>
            </div>
            <div className="modal-body">
              <div className="field">
                <label className="label">Nội dung giao dịch sẽ tạo</label>
                <div
                  className="input"
                  style={{
                    background: 'var(--surface-2)',
                    padding: '10px 14px',
                    fontSize: 14,
                    fontWeight: 500,
                    color: 'var(--text)',
                  }}
                >
                  {getDuesModalDescription(duesModal.memberName, duesModal.month)}
                </div>
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                Chọn <strong>Tạo giao dịch</strong> để tự động tạo khoản thu hội phí, hoặc <strong>Đã tạo thủ công</strong> nếu bạn đã ghi nhận giao dịch trước đó.
              </div>
              {duesModalError && (
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: 9,
                    background: 'oklch(0.62 0.20 25 / 0.10)',
                    color: 'var(--loss)',
                    fontSize: 13,
                    fontWeight: 500,
                    marginTop: 8,
                  }}
                >
                  {duesModalError}
                </div>
              )}
            </div>
            <div className="modal-foot" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                className="btn"
                onClick={() => setDuesModal(null)}
                disabled={duesModalSubmitting}
              >
                Hủy
              </button>
              <button
                className="btn"
                onClick={handleDuesConfirmManual}
                disabled={duesModalSubmitting}
                style={{ marginLeft: 'auto' }}
              >
                {duesModalSubmitting ? 'Đang xử lý...' : 'Đã tạo thủ công'}
              </button>
              <button
                className="btn primary"
                onClick={handleDuesCreateTransaction}
                disabled={duesModalSubmitting}
              >
                {duesModalSubmitting ? 'Đang tạo...' : 'Tạo giao dịch'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unmark paid confirmation modal (when linked transaction exists) */}
      {duesModal && duesModal.mode === 'unmark-paid' && (
        <div className="modal-backdrop" onClick={() => !duesModalSubmitting && setDuesModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <div className="modal-head">
              <div>
                <h3 style={{ fontSize: 18, color: 'var(--loss)' }}>Hủy xác nhận đóng quỹ</h3>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  {duesModal.memberName} · {formatMonthOption(duesModal.month)}
                </div>
              </div>
              <button className="btn ghost icon" onClick={() => !duesModalSubmitting && setDuesModal(null)}>
                <Icon name="x" size={16} />
              </button>
            </div>
            <div className="modal-body">
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 9,
                  background: 'oklch(0.75 0.16 70 / 0.10)',
                  border: '1px solid oklch(0.75 0.16 70 / 0.25)',
                  fontSize: 13,
                  lineHeight: 1.5,
                }}
              >
                <div style={{ fontWeight: 600, marginBottom: 4, color: 'var(--text)' }}>
                  ⚠️ Khoản đóng quỹ này đang gắn với giao dịch:
                </div>
                <div style={{ color: 'var(--text-muted)' }}>
                  "{duesModal.linkedTransactionDesc}"
                </div>
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.5, marginTop: 12 }}>
                Bạn muốn <strong>giữ</strong> giao dịch trong sổ sách hay <strong>xóa</strong> luôn giao dịch?
              </div>
              {duesModalError && (
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: 9,
                    background: 'oklch(0.62 0.20 25 / 0.10)',
                    color: 'var(--loss)',
                    fontSize: 13,
                    fontWeight: 500,
                    marginTop: 8,
                  }}
                >
                  {duesModalError}
                </div>
              )}
            </div>
            <div className="modal-foot" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                className="btn"
                onClick={() => setDuesModal(null)}
                disabled={duesModalSubmitting}
              >
                Không hủy
              </button>
              <button
                className="btn"
                onClick={handleUnmarkKeepTransaction}
                disabled={duesModalSubmitting}
                style={{ marginLeft: 'auto' }}
              >
                {duesModalSubmitting ? 'Đang xử lý...' : 'Giữ giao dịch'}
              </button>
              <button
                className="btn primary"
                onClick={handleUnmarkDeleteTransaction}
                disabled={duesModalSubmitting}
                style={{ background: 'var(--loss)', borderColor: 'var(--loss)' }}
              >
                {duesModalSubmitting ? 'Đang xóa...' : 'Xóa giao dịch'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ============ ContributionsView Component ============

function ContributionsView({ transactions, members }: { transactions: Transaction[]; members: MemberWithProfile[] }) {
  const [categoryFilter, setCategoryFilter] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [searchTerm, setSearchTerm] = useState('')

  const memberMap = useMemo(() => {
    const map = new Map<string, MemberWithProfile>()
    for (const m of members) map.set(m.user_id, m)
    return map
  }, [members])

  const getPayerName = useCallback((tx: Transaction): string => {
    if (tx.paid_by) {
      const member = memberMap.get(tx.paid_by)
      if (member) return member.full_name
    }
    return parseDescription(tx.description).memberName
  }, [memberMap])

  const contributions = useMemo(
    () => transactions.filter(t => t.type === 'INCOME' && t.category !== 'Hội phí'),
    [transactions]
  )

  const filteredContributions = useMemo(() => {
    let result = contributions
    if (categoryFilter) result = result.filter(t => t.category === categoryFilter)
    if (startDate) result = result.filter(t => t.transaction_date >= startDate)
    if (endDate) result = result.filter(t => t.transaction_date <= endDate)
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase()
      result = result.filter(t => getPayerName(t).toLowerCase().includes(term))
    }
    return [...result].sort((a, b) => b.transaction_date.localeCompare(a.transaction_date))
  }, [contributions, categoryFilter, startDate, endDate, searchTerm, getPayerName])

  const totalAmount = useMemo(
    () => filteredContributions.reduce((sum, t) => sum + t.amount, 0),
    [filteredContributions]
  )

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 16, alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 180px', maxWidth: 280 }}>
          <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none', display: 'flex' }}>
            <Icon name="search" size={14} />
          </span>
          <input type="text" placeholder="Tìm người đóng góp..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="input" style={{ paddingLeft: 32 }} />
        </div>
        <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} className="input" style={{ flex: '0 1 auto', width: 'auto', minWidth: 160 }}>
          <option value="">Tất cả danh mục</option>
          <option value="Mạnh thường quân">Mạnh thường quân</option>
          <option value="Khác">Khác</option>
        </select>
        <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="input" style={{ flex: '0 1 auto', width: 'auto', minWidth: 140 }} />
        <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="input" style={{ flex: '0 1 auto', width: 'auto', minWidth: 140 }} />
      </div>

      <div style={{ marginBottom: 16, fontWeight: 600, fontSize: 15 }}>
        Tổng đóng góp: <span style={{ color: 'var(--win)' }}>{fmtVND(totalAmount)}</span>
        <span style={{ color: 'var(--text-muted)', fontWeight: 400, fontSize: 13, marginLeft: 8 }}>({filteredContributions.length} giao dịch)</span>
      </div>

      {filteredContributions.length === 0 ? (
        <div className="card" style={{ padding: 20 }}>
          <p style={{ color: 'var(--text-muted)' }}>Không tìm thấy giao dịch</p>
        </div>
      ) : (
        <div className="card" style={{ overflow: 'auto', padding: 0 }}>
          <table className="tbl">
            <thead>
              <tr>
                <th>Người đóng góp</th>
                <th>Ngày</th>
                <th>Nội dung</th>
                <th style={{ textAlign: 'right' }}>Số tiền</th>
                <th>Danh mục</th>
              </tr>
            </thead>
            <tbody>
              {filteredContributions.map(tx => {
                const payerName = getPayerName(tx)
                const { content } = parseDescription(tx.description)
                return (
                  <tr key={tx.id}>
                    <td style={{ fontWeight: 500, whiteSpace: 'nowrap' }}>{payerName}</td>
                    <td style={{ whiteSpace: 'nowrap', color: 'var(--text-muted)' }}>{fmtDate(tx.transaction_date)}</td>
                    <td>{content || tx.description}</td>
                    <td style={{ textAlign: 'right', fontWeight: 600, color: 'var(--win)', whiteSpace: 'nowrap' }}>{fmtVND(tx.amount)}</td>
                    <td style={{ whiteSpace: 'nowrap', color: 'var(--text-muted)' }}>{tx.category || '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ============ Report Page ============

export default function ReportPage() {
  // Auth
  const { profile } = useAuth()
  const { activeClub } = useClub()
  const isAdmin = profile?.role === 'ADMIN'
  const clubId = activeClub?.club.id ?? ''

  // Tab state
  const [activeTab, setActiveTab] = useState<ReportTab>('report')

  // Filter state
  const [period, setPeriod] = useState<PeriodKey>('month')
  const [typeFilter, setTypeFilter] = useState<'all' | 'INCOME' | 'EXPENSE'>('all')
  const [categoryFilter, setCategoryFilter] = useState('all')

  // Data state
  const [allTransactions, setAllTransactions] = useState<Transaction[]>([])
  const [members, setMembers] = useState<MemberWithProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)

  // Selection state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  // Edit/View/Delete state
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null)
  const [viewingTransaction, setViewingTransaction] = useState<Transaction | null>(null)
  const [deletingTransaction, setDeletingTransaction] = useState<Transaction | null>(null)
  const [deleteSubmitting, setDeleteSubmitting] = useState(false)

  // Load data
  const loadData = useCallback(async () => {
    if (!clubId) return
    try {
      setLoading(true)
      setError(null)

      const [txData, memberData] = await Promise.all([
        getTransactions(clubId),
        getMembers(clubId),
      ])

      setAllTransactions(txData)
      setMembers(memberData)
    } catch {
      setError('Không thể tải dữ liệu báo cáo. Vui lòng thử lại.')
    } finally {
      setLoading(false)
    }
  }, [clubId])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Client-side filtering
  const filteredTransactions = useMemo(() => {
    let txs = allTransactions

    // Filter by period (date range)
    const range = getDateRange(period)
    if (range.from) {
      txs = txs.filter((t) => t.transaction_date >= range.from!)
    }
    if (range.to) {
      txs = txs.filter((t) => t.transaction_date <= range.to!)
    }

    // Filter by type
    if (typeFilter !== 'all') {
      txs = txs.filter((t) => t.type === typeFilter)
    }

    // Filter by category
    if (categoryFilter !== 'all') {
      txs = txs.filter((t) => (t.category || 'Khác') === categoryFilter)
    }

    return txs
  }, [allTransactions, period, typeFilter, categoryFilter])

  // Computed summary from filtered transactions
  const filteredSummary = useMemo(() => {
    const income = filteredTransactions
      .filter((t) => t.type === 'INCOME')
      .reduce((s, t) => s + t.amount, 0)
    const expense = filteredTransactions
      .filter((t) => t.type === 'EXPENSE')
      .reduce((s, t) => s + t.amount, 0)
    return {
      income,
      expense,
      balance: income - expense,
      count: filteredTransactions.length,
    }
  }, [filteredTransactions])

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / ITEMS_PER_PAGE))
  const paginatedTransactions = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE
    return filteredTransactions.slice(start, start + ITEMS_PER_PAGE)
  }, [filteredTransactions, currentPage])

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1)
    setSelectedIds(new Set())
  }, [period, typeFilter, categoryFilter])

  // Selection handlers
  const toggleSelectAll = () => {
    if (selectedIds.size === paginatedTransactions.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(paginatedTransactions.map((t) => t.id)))
    }
  }

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  // Delete handler
  const handleDeleteTransaction = async () => {
    if (!deletingTransaction) return
    setDeleteSubmitting(true)
    try {
      await deleteTransaction(deletingTransaction.id)
      setAllTransactions(prev => prev.filter(t => t.id !== deletingTransaction.id))
      setDeletingTransaction(null)
    } catch {
      // ignore
    } finally {
      setDeleteSubmitting(false)
    }
  }

  // No club selected
  if (!activeClub) {
    return (
      <>
        <PageHeader title="Báo cáo tài chính" sub="Chọn câu lạc bộ để xem báo cáo" />
        <div className="page-body">
          <NoClubPrompt />
        </div>
      </>
    )
  }

  // Loading state
  if (loading) {
    return (
      <>
        <PageHeader title="Báo cáo tài chính" sub="Đang tải..." />
        <div className="page-body" style={{ textAlign: 'center', padding: '60px 28px' }}>
          <p style={{ color: 'var(--text-muted)' }}>Đang tải dữ liệu báo cáo...</p>
        </div>
      </>
    )
  }

  // Error state
  if (error) {
    return (
      <>
        <PageHeader title="Báo cáo tài chính" sub="Lỗi" />
        <div className="page-body" style={{ textAlign: 'center', padding: '60px 28px' }}>
          <p style={{ color: 'var(--loss)' }}>{error}</p>
          <button className="btn primary" onClick={loadData} style={{ marginTop: 16 }}>
            Thử lại
          </button>
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Báo cáo tài chính"
        sub={
          activeTab === 'report' ? (
            <span>
              {filteredTransactions.length} giao dịch ·{' '}
              <span style={filteredSummary.balance < 0 ? {
                background: 'var(--loss)',
                color: 'white',
                padding: '2px 8px',
                borderRadius: 6,
                fontWeight: 600,
              } : undefined}>
                {fmtVND(filteredSummary.balance)} ròng
              </span>
            </span>
          ) : activeTab === 'dues' ? 'Theo dõi đóng quỹ tháng' : 'Đóng góp ngoài hội phí'
        }
        actions={
          activeTab === 'report' ? (
            <>
              <button className="btn">
                <Icon name="download" size={14} /> Excel
              </button>
              <button className="btn">
                <Icon name="download" size={14} /> CSV
              </button>
            </>
          ) : undefined
        }
      />
      <div className="page-body">
        {/* Tab navigation */}
        <div className="seg" style={{ marginBottom: 16 }}>
          <button className={activeTab === 'report' ? 'active' : ''} onClick={() => setActiveTab('report')}>
            Báo cáo
          </button>
          <button className={activeTab === 'dues' ? 'active' : ''} onClick={() => setActiveTab('dues')}>
            Quỹ tháng
          </button>
          <button className={activeTab === 'contributions' ? 'active' : ''} onClick={() => setActiveTab('contributions')}>
            Đóng góp khác
          </button>
        </div>

        {/* Dues tab */}
        {activeTab === 'dues' && (
          <MonthlyDuesView members={members} isAdmin={isAdmin} clubId={clubId} />
        )}

        {/* Contributions tab */}
        {activeTab === 'contributions' && (
          <ContributionsView transactions={allTransactions} members={members} />
        )}

        {/* Report tab */}
        {activeTab === 'report' && (
          <>
        {/* Filter bar */}
        <div className="card" style={{ marginBottom: 16, padding: 16 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'flex-end' }}>
            <div className="field" style={{ minWidth: 200, flex: 1 }}>
              <label className="label">Thời gian</label>
              <div className="seg">
                {PERIOD_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    className={period === opt.key ? 'active' : ''}
                    onClick={() => setPeriod(opt.key)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="field" style={{ minWidth: 160 }}>
              <label className="label">Loại</label>
              <select
                className="input"
                value={typeFilter}
                onChange={(e) =>
                  setTypeFilter(e.target.value as 'all' | 'INCOME' | 'EXPENSE')
                }
              >
                <option value="all">Tất cả</option>
                <option value="INCOME">Thu</option>
                <option value="EXPENSE">Chi</option>
              </select>
            </div>
            <div className="field" style={{ minWidth: 200 }}>
              <label className="label">Danh mục</label>
              <select
                className="input"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="all">Tất cả</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Summary cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: 14,
            marginBottom: 16,
          }}
        >
          <div className="stat-tile">
            <div className="stat-label">Tổng thu</div>
            <div className="stat-value tabular" style={{ color: 'var(--win)' }}>
              {fmtVND(filteredSummary.income)}
            </div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">Tổng chi</div>
            <div className="stat-value tabular" style={{ color: 'var(--loss)' }}>
              {fmtVND(filteredSummary.expense)}
            </div>
          </div>
          <div className={`stat-tile${filteredSummary.balance < 0 ? ' accent negative' : ''}`}>
            <div className="stat-label">Ròng</div>
            <div
              className="stat-value tabular"
              style={{
                color: filteredSummary.balance < 0
                  ? 'white'
                  : filteredSummary.balance >= 0
                    ? 'var(--win)'
                    : 'var(--loss)',
              }}
            >
              {filteredSummary.balance >= 0 ? '+' : ''}
              {fmtVND(filteredSummary.balance)}
            </div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">Số giao dịch</div>
            <div className="stat-value tabular">{filteredSummary.count}</div>
          </div>
        </div>

        {/* Full transaction table */}
        <div className="card" style={{ padding: 0 }}>
          <div style={{ overflowX: 'auto' }}>
            <table className="tbl">
              <thead>
                <tr>
                  {isAdmin && (
                    <th style={{ width: 50 }}>
                      <input
                        type="checkbox"
                        checked={
                          paginatedTransactions.length > 0 &&
                          selectedIds.size === paginatedTransactions.length
                        }
                        onChange={toggleSelectAll}
                      />
                    </th>
                  )}
                  <th>Ngày</th>
                  <th>Nội dung</th>
                  <th>Phân loại</th>
                  <th>Loại</th>
                  <th style={{ textAlign: 'right' }}>Số tiền</th>
                  {isAdmin && <th style={{ width: 100 }}></th>}
                </tr>
              </thead>
              <tbody>
                {paginatedTransactions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={isAdmin ? 7 : 5}
                      style={{ textAlign: 'center', color: 'var(--text-faint)', padding: 40 }}
                    >
                      Không có giao dịch nào phù hợp với bộ lọc
                    </td>
                  </tr>
                ) : (
                  paginatedTransactions.map((t) => {
                    const catColor = getCategoryColor(t.category)
                    return (
                      <tr key={t.id}>
                        {isAdmin && (
                          <td>
                            <input
                              type="checkbox"
                              checked={selectedIds.has(t.id)}
                              onChange={() => toggleSelect(t.id)}
                            />
                          </td>
                        )}
                        <td className="tabular" style={{ fontSize: 13 }}>
                          {fmtDate(t.transaction_date)}
                        </td>
                        <td style={{ fontWeight: 500 }}>{t.description}</td>
                        <td>
                          <span
                            className="chip"
                            style={{
                              background: catColor + '22',
                              color: catColor,
                              borderColor: catColor + '44',
                            }}
                          >
                            {t.category || 'Khác'}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`chip ${t.type === 'INCOME' ? 'win' : 'loss'}`}
                          >
                            {t.type === 'INCOME' ? 'Thu' : 'Chi'}
                          </span>
                        </td>
                        <td
                          className="tabular"
                          style={{
                            textAlign: 'right',
                            fontWeight: 700,
                            color:
                              t.type === 'INCOME' ? 'var(--win)' : 'var(--loss)',
                          }}
                        >
                          {t.type === 'INCOME' ? '+' : '-'}
                          {fmtVND(t.amount)}
                        </td>
                        {isAdmin && (
                          <td>
                            <div style={{ display: 'flex', gap: 4 }}>
                              <button className="btn ghost sm icon" onClick={() => setViewingTransaction(t)}>
                                <Icon name="eye" size={14} />
                              </button>
                              <button className="btn ghost sm icon" onClick={() => setEditingTransaction(t)}>
                                <Icon name="edit" size={14} />
                              </button>
                              <button className="btn ghost sm icon" onClick={() => setDeletingTransaction(t)}>
                                <Icon name="trash" size={14} />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination controls */}
          <div
            style={{
              padding: '12px 16px',
              borderTop: '1px solid var(--border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 13,
              color: 'var(--text-muted)',
            }}
          >
            <span>
              Hiển thị {paginatedTransactions.length} / {filteredTransactions.length} giao dịch
              {filteredTransactions.length !== allTransactions.length &&
                ` (tổng ${allTransactions.length})`}
            </span>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <button
                className="btn sm"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                ← Trước
              </button>
              <span className="tabular" style={{ padding: '0 8px' }}>
                {currentPage} / {totalPages}
              </span>
              <button
                className="btn sm"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              >
                Sau →
              </button>
            </div>
          </div>
        </div>
          </>
        )}

        {/* Edit Transaction Modal */}
        <AddTransactionModal
          open={!!editingTransaction}
          onClose={() => setEditingTransaction(null)}
          onSuccess={loadData}
          editTransaction={editingTransaction}
          clubId={clubId}
        />

        {/* View Transaction Modal */}
        {viewingTransaction && (
          <div className="modal-backdrop" onClick={() => setViewingTransaction(null)}>
            <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 480 }}>
              <div className="modal-head">
                <div>
                  <h3 style={{ fontSize: 18 }}>Chi tiết giao dịch</h3>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                    Mã: {viewingTransaction.id.slice(0, 8)}
                  </div>
                </div>
                <button className="btn ghost icon" onClick={() => setViewingTransaction(null)}>
                  <Icon name="x" size={16} />
                </button>
              </div>
              <div className="modal-body">
                <div style={{ display: 'grid', gap: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>Loại</span>
                    <span className={`chip ${viewingTransaction.type === 'INCOME' ? 'win' : 'loss'}`}>
                      {viewingTransaction.type === 'INCOME' ? 'Thu' : 'Chi'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>Số tiền</span>
                    <span className="tabular" style={{ fontWeight: 700, fontSize: 18, color: viewingTransaction.type === 'INCOME' ? 'var(--win)' : 'var(--loss)' }}>
                      {viewingTransaction.type === 'INCOME' ? '+' : '-'}{fmtVND(viewingTransaction.amount)}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>Nội dung</span>
                    <span style={{ fontWeight: 500 }}>{viewingTransaction.description}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>Phân loại</span>
                    <span>{viewingTransaction.category || 'Khác'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>Ngày</span>
                    <span className="tabular">{fmtDate(viewingTransaction.transaction_date)}</span>
                  </div>
                  {viewingTransaction.receipt_url && (
                    <div style={{ marginTop: 8 }}>
                      <div style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 8 }}>Ảnh minh chứng</div>
                      <img
                        src={viewingTransaction.receipt_url}
                        alt="Minh chứng"
                        style={{
                          maxWidth: '100%',
                          maxHeight: 300,
                          borderRadius: 9,
                          border: '1px solid var(--border)',
                          objectFit: 'contain',
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>
              <div className="modal-foot">
                <button className="btn" onClick={() => setViewingTransaction(null)}>Đóng</button>
                {isAdmin && (
                  <button className="btn primary" onClick={() => { setEditingTransaction(viewingTransaction); setViewingTransaction(null) }}>
                    <Icon name="edit" size={14} /> Sửa
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {deletingTransaction && (
          <div className="modal-backdrop" onClick={() => !deleteSubmitting && setDeletingTransaction(null)}>
            <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
              <div className="modal-head">
                <div>
                  <h3 style={{ fontSize: 18, color: 'var(--loss)' }}>Xóa giao dịch</h3>
                </div>
                <button className="btn ghost icon" onClick={() => !deleteSubmitting && setDeletingTransaction(null)}>
                  <Icon name="x" size={16} />
                </button>
              </div>
              <div className="modal-body">
                <p style={{ fontSize: 14, lineHeight: 1.5 }}>
                  Bạn có chắc muốn xóa giao dịch <strong>"{deletingTransaction.description}"</strong> ({fmtVND(deletingTransaction.amount)})?
                </p>
                {deletingTransaction.receipt_url && (
                  <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 8 }}>
                    Ảnh minh chứng đính kèm cũng sẽ bị xóa.
                  </p>
                )}
                <p style={{ fontSize: 13, color: 'var(--loss)', marginTop: 8 }}>
                  Hành động này không thể hoàn tác.
                </p>
              </div>
              <div className="modal-foot">
                <button className="btn" onClick={() => setDeletingTransaction(null)} disabled={deleteSubmitting}>
                  Hủy
                </button>
                <button
                  className="btn primary"
                  onClick={handleDeleteTransaction}
                  disabled={deleteSubmitting}
                  style={{ background: 'var(--loss)', borderColor: 'var(--loss)' }}
                >
                  {deleteSubmitting ? 'Đang xóa...' : 'Xóa giao dịch'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
