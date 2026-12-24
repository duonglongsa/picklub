import { useState, useEffect, useCallback, useMemo } from 'react'
import { PageHeader } from '../components/PageHeader'
import { Icon } from '../components/Icon'
import { AddTransactionModal } from '../components/AddTransactionModal'
import { NoClubPrompt } from '../components/NoClubPrompt'
import { getTransactions, getMonthlyDues, saveMonthlyDue, deleteTransaction, deleteReceiptFile } from '../services/finance'
import type { MonthlyDueWithProfile } from '../services/finance'
import { getMembers } from '../services/leaderboard'
import { parseDescription } from '../utils/descriptionParser'
import { fmtVND, fmtDate } from '../utils/formatters'
import { useClub } from '../contexts/ClubContext'
import type { Transaction, DuesStatus } from '../lib/database.types'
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

function getDateRange(period: PeriodKey, to: string): { from?: string; to?: string } {
  if (period === 'custom') return {}

  // transaction_date is a calendar date, not a UTC timestamp.
  // Use UTC solely for arithmetic on the Vietnam calendar day.
  const [year, month, day] = to.split('-').map(Number)

  switch (period) {
    case 'week': {
      const from = new Date(Date.UTC(year, month - 1, day - 7))
      return { from: from.toISOString().slice(0, 10), to }
    }
    case 'month':
      return { from: to.slice(0, 7) + '-01', to }
    case 'quarter': {
      const qMonth = Math.floor((month - 1) / 3) * 3 + 1
      return { from: `${year}-${String(qMonth).padStart(2, '0')}-01`, to }
    }
    case 'year':
      return { from: `${year}-01-01`, to }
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

const DUES_LABELS: Record<DuesStatus, string> = {
  unpaid: 'Chưa đóng',
  paid: 'Đã đóng',
  exempt: 'Không tham gia',
}

function vietnamDate() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date())
  return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type)?.value).join('-')
}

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

function MonthlyDuesView({ members, isAdmin, clubId, transactions, onTransactionsChanged }: {
  members: MemberWithProfile[]
  isAdmin: boolean
  clubId: string
  transactions: Transaction[]
  onTransactionsChanged: () => Promise<void>
}) {
  const [dues, setDues] = useState<MonthlyDueWithProfile[]>([])
  const [startMonth, setStartMonth] = useState(() => vietnamDate().slice(0, 7) + '-01')
  const [endMonth, setEndMonth] = useState(startMonth)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [searchTerm, setSearchTerm] = useState('')
  const [selection, setSelection] = useState<{
    userId: string
    name: string
    month: string
    current?: MonthlyDueWithProfile
  } | null>(null)
  const [status, setStatus] = useState<DuesStatus>('unpaid')
  const [amount, setAmount] = useState('400000')
  const [date, setDate] = useState(vietnamDate)
  const [selectedTransaction, setSelectedTransaction] = useState('')
  const [deleteLinked, setDeleteLinked] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const allAvailableMonths = useMemo(getAllAvailableMonths, [])
  const months = useMemo(() => allAvailableMonths.filter(m => m >= startMonth && m <= endMonth),
    [allAvailableMonths, startMonth, endMonth])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError(false)
    getMonthlyDues(clubId, startMonth, endMonth).then(data => {
      if (!cancelled) setDues(data)
    }).catch(() => {
      if (!cancelled) {
        setDues([])
        setLoadError(true)
      }
    }).finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => { cancelled = true }
  }, [clubId, startMonth, endMonth, refresh])

  const dueByCell = useMemo(() => new Map(dues.map(due => [due.user_id + due.month, due])), [dues])
  const activeMembers = useMemo(() => new Map(members.map(member => [member.user_id, member])), [members])
  const rows = useMemo(() => {
    const names = new Map(members.map(member => [member.user_id, member.full_name]))
    for (const due of dues) {
      if (!names.has(due.user_id)) names.set(due.user_id, due.profiles?.full_name || 'Thành viên cũ')
    }
    return [...names].map(([id, name]) => ({ id, name }))
      .filter(row => row.name.toLocaleLowerCase('vi').includes(searchTerm.trim().toLocaleLowerCase('vi')))
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
  }, [members, dues, searchTerm])

  function getCellStatus(userId: string, month: string): DuesStatus | undefined {
    const due = dueByCell.get(userId + month)
    const joined = activeMembers.get(userId)?.joined_at.slice(0, 7)
    return due?.status ?? (joined && joined <= month.slice(0, 7) ? 'unpaid' : undefined)
  }

  function openCell(userId: string, name: string, month: string) {
    const current = dueByCell.get(userId + month)
    setSelection({ userId, name, month, current })
    setStatus(current?.status ?? 'unpaid')
    setSelectedTransaction('')
    setAmount('400000')
    setDate(vietnamDate())
    setDeleteLinked(false)
    setSaveError(null)
    setNotice(null)
  }

  const linkedTransaction = transactions.find(tx => tx.id === selection?.current?.transaction_id)
  const usedTransactions = new Set(dues.map(due => due.transaction_id))
  const candidates = transactions.filter(tx =>
    selection && tx.paid_by === selection.userId && tx.category === 'Hội phí' &&
    tx.type === 'INCOME' && !usedTransactions.has(tx.id))
  const attachingLegacyPayment = status === 'paid' && selection?.current?.status === 'paid' &&
    !selection.current.transaction_id
  const needsPayment = status === 'paid' && !selection?.current?.transaction_id
  const changed = selection && (status !== (selection.current?.status ?? 'unpaid') || attachingLegacyPayment)
  const invalidPayment = needsPayment && (attachingLegacyPayment && !selectedTransaction ||
    !selectedTransaction && (!Number.isSafeInteger(Number(amount)) || Number(amount) <= 0 || !date))

  async function saveSelection() {
    if (!selection || !isAdmin || saving || !changed || invalidPayment) return
    setSaving(true)
    setSaveError(null)
    try {
      const saved = await saveMonthlyDue({
        clubId, userId: selection.userId, month: selection.month, status,
        current: selection.current,
        transactionId: needsPayment && selectedTransaction ? selectedTransaction : undefined,
        amount: needsPayment && !selectedTransaction ? Number(amount) : undefined,
        date: needsPayment && !selectedTransaction ? date : undefined,
        deleteLinked: status !== 'paid' && deleteLinked,
      })
      setDues(previous => [
        ...previous.filter(due => due.id !== saved.id),
        { ...saved, profiles: { full_name: selection.name } },
      ])
      setSelection(null)
      try {
        await onTransactionsChanged()
        if (status !== 'paid' && deleteLinked && linkedTransaction?.receipt_url) {
          await deleteReceiptFile(linkedTransaction.receipt_url)
        }
      } catch {
        setNotice('Đã lưu quỹ tháng. Vui lòng tải lại để kiểm tra sổ giao dịch và biên lai.')
      }
    } catch (error) {
      const message = error && typeof error === 'object' && 'message' in error ? String(error.message) : ''
      setSaveError(message.startsWith('Trạng thái quỹ') ? message :
        'Không thể lưu. Kiểm tra giao dịch đã được liên kết hay chưa, hoặc tải lại dữ liệu.')
    } finally {
      setSaving(false)
    }
  }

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
          aria-label="Từ tháng"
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
          aria-label="Đến tháng"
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
            Nhấn vào ô để chọn trạng thái
          </span>
        )}
      </div>

      {notice && <p role="status">{notice}</p>}
      {loadError ? (
        <div className="card" style={{ padding: 20 }}>
          <p role="alert">Không thể tải dữ liệu quỹ tháng.</p>
          <button className="btn" onClick={() => setRefresh(value => value + 1)}>Thử lại</button>
        </div>
      ) : loading ? (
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
              {rows.map(row => (
                <tr key={row.id}>
                  <td style={{ position: 'sticky', left: 0, background: 'var(--surface)', whiteSpace: 'nowrap' }}>
                    {row.name}
                  </td>
                  {months.map(month => {
                    const cellStatus = getCellStatus(row.id, month)
                    const due = dueByCell.get(row.id + month)
                    const missingLink = due?.status === 'paid' && !due.transaction_id
                    const label = cellStatus ? DUES_LABELS[cellStatus] : 'Ngoài thời gian tham gia'
                    const display = cellStatus ? DUES_STATUS_DISPLAY[cellStatus] : null
                    const text = display ? display.label + (missingLink ? '*' : '') : '·'
                    return (
                      <td key={month} style={{ textAlign: 'center', color: display?.color }}>
                        {isAdmin && cellStatus ? (
                          <button className="btn ghost sm" title={label}
                            aria-label={row.name + ' · ' + formatMonthOption(month) + ' · ' + label}
                            onClick={() => openCell(row.id, row.name, month)} disabled={saving}>
                            {text}
                          </button>
                        ) : <span title={label}>{text}</span>}
                      </td>
                    )
                  })}
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={months.length + 1} style={{ textAlign: 'center', color: 'var(--text-faint)' }}>
                    Không tìm thấy thành viên
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr>
                <td style={{ position: 'sticky', left: 0, background: 'var(--surface)', fontWeight: 600, zIndex: 1 }}>{searchTerm.trim() ? 'Tổng theo tìm kiếm' : 'Tổng kết'}</td>
                {months.map(month => {
                  const statuses = rows.map(row => getCellStatus(row.id, month))
                  const s = {
                    paid: statuses.filter(value => value === 'paid').length,
                    unpaid: statuses.filter(value => value === 'unpaid').length,
                    exempt: statuses.filter(value => value === 'exempt').length,
                  }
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

      <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
        ✓* Đã đóng, chưa gắn giao dịch. Dấu chấm là ngoài thời gian tham gia.
      </p>
      {selection && isAdmin && (
        <div className="modal-backdrop" onClick={() => !saving && setSelection(null)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="dues-heading"
            onClick={event => event.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="modal-head">
              <div>
                <h3 id="dues-heading">Cập nhật quỹ tháng</h3>
                <p>{selection.name} · {formatMonthOption(selection.month)}</p>
              </div>
            </div>
            <div className="modal-body">
              <div className="field">
                <label className="label" htmlFor="dues-status">Trạng thái</label>
                <select id="dues-status" className="input" value={status} disabled={saving}
                  onChange={event => setStatus(event.target.value as DuesStatus)}>
                  <option value="unpaid">Chưa đóng</option>
                  <option value="paid" disabled={!activeMembers.has(selection.userId)}>Đã đóng</option>
                  <option value="exempt">Không tham gia</option>
                </select>
              </div>
              {needsPayment && (
                <div className="field">
                  <label className="label" htmlFor="dues-transaction">Khoản thu hội phí</label>
                  <select id="dues-transaction" className="input" value={selectedTransaction} disabled={saving}
                    onChange={event => setSelectedTransaction(event.target.value)}>
                    <option value="">{attachingLegacyPayment ? 'Chọn giao dịch đã ghi nhận' : 'Tạo khoản thu mới'}</option>
                    {candidates.map(tx => (
                      <option key={tx.id} value={tx.id}>
                        {fmtDate(tx.transaction_date)} · {fmtVND(tx.amount)} · {tx.description}
                      </option>
                    ))}
                  </select>
                  {!selectedTransaction && !attachingLegacyPayment && (
                    <>
                      <label className="label" htmlFor="dues-amount">Số tiền (₫)</label>
                      <input id="dues-amount" className="input" type="number" min="1" step="1" value={amount}
                        onChange={event => setAmount(event.target.value)} disabled={saving} />
                      <label className="label" htmlFor="dues-date">Ngày thu</label>
                      <input id="dues-date" className="input" type="date" value={date}
                        onChange={event => setDate(event.target.value)} disabled={saving} />
                    </>
                  )}
                </div>
              )}
              {selection.current?.transaction_id && (
                <p>{linkedTransaction
                  ? fmtVND(linkedTransaction.amount) + ' · ' + linkedTransaction.description
                  : 'Khoản quỹ đã gắn giao dịch.'}</p>
              )}
              {status !== 'paid' && selection.current?.transaction_id && (
                <label>
                  <input type="checkbox" checked={deleteLinked} disabled={saving}
                    onChange={event => setDeleteLinked(event.target.checked)} />
                  {' '}Xóa khoản thu liên kết khỏi sổ giao dịch
                </label>
              )}
              {saveError && <p role="alert">{saveError}</p>}
            </div>
            <div className="modal-foot">
              <button className="btn" onClick={() => setSelection(null)} disabled={saving}>Hủy</button>
              <button className="btn primary" onClick={saveSelection} disabled={saving || !changed || invalidPayment}>
                {saving ? 'Đang lưu…' : 'Lưu'}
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
  const { activeClub, isAdmin } = useClub()
  const clubId = activeClub?.club.id ?? ''

  // Tab state
  const [activeTab, setActiveTab] = useState<ReportTab>('report')

  // Filter state
  const [period, setPeriod] = useState<PeriodKey>('month')
  const [reportDate, setReportDate] = useState(vietnamDate)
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
  const [deleteError, setDeleteError] = useState<string | null>(null)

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

  // Refresh the calendar day even if the report stays open across midnight.
  useEffect(() => {
    const refreshDate = () => setReportDate(vietnamDate())
    window.addEventListener('focus', refreshDate)
    const timer = window.setInterval(refreshDate, 60_000)
    return () => {
      window.removeEventListener('focus', refreshDate)
      window.clearInterval(timer)
    }
  }, [])

  const rangeDate = period === 'custom' ? '' : reportDate

  // Client-side filtering
  const filteredTransactions = useMemo(() => {
    let txs = allTransactions

    // Filter by period (date range)
    const range = getDateRange(period, rangeDate)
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
  }, [allTransactions, period, rangeDate, typeFilter, categoryFilter])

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
  }, [period, rangeDate, typeFilter, categoryFilter])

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
    setDeleteError(null)
    try {
      await deleteTransaction(deletingTransaction.id)
      setAllTransactions(prev => prev.filter(t => t.id !== deletingTransaction.id))
      setDeletingTransaction(null)
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Không thể xóa giao dịch.')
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
          <MonthlyDuesView key={clubId} members={members} isAdmin={isAdmin} clubId={clubId}
            transactions={allTransactions} onTransactionsChanged={async () => {
              setAllTransactions(await getTransactions(clubId))
            }} />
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
                              <button className="btn ghost sm icon" onClick={() => { setDeleteError(null); setDeletingTransaction(t) }}>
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
                {deleteError && <p role="alert">{deleteError}</p>}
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
