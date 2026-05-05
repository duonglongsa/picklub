import { useState, useEffect, useCallback, useMemo } from 'react'
import { PageHeader } from '../components/PageHeader'
import { Icon } from '../components/Icon'
import { getTransactions } from '../services/finance'
import { getMembers } from '../services/leaderboard'
import { parseDescription, extractDuesMonth } from '../utils/descriptionParser'
import { fmtVND, fmtDate } from '../utils/formatters'
import { useAuth } from '../contexts/AuthContext'
import type { Transaction, Profile } from '../lib/database.types'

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

interface DuesCell {
  status: 'paid' | 'unpaid'
  amount?: number
  transactionDate?: string
}

interface DuesMatrixRow {
  member: Profile
  cells: Record<string, DuesCell>
}

interface DuesMatrix {
  months: string[]
  rows: DuesMatrixRow[]
  summary: Record<string, { paid: number; unpaid: number }>
}

// ============ MonthlyDuesView Component ============

function MonthlyDuesView({ transactions, members }: { transactions: Transaction[]; members: Profile[] }) {
  const [startMonth, setStartMonth] = useState('')
  const [endMonth, setEndMonth] = useState('')
  const [searchTerm, setSearchTerm] = useState('')

  const duesTransactions = useMemo(
    () => transactions.filter(t => t.category === 'Hội phí' && t.type === 'INCOME'),
    [transactions]
  )

  const duesLookup = useMemo(() => {
    const map = new Map<string, Map<string, { amount: number; date: string }>>()
    for (const tx of duesTransactions) {
      const month = extractDuesMonth(tx.description, tx.transaction_date)
      const key = tx.paid_by ?? parseDescription(tx.description).memberName.toLowerCase()
      if (!map.has(key)) map.set(key, new Map())
      map.get(key)!.set(month, { amount: tx.amount, date: tx.transaction_date })
    }
    return map
  }, [duesTransactions])

  const allMonths = useMemo(() => {
    const monthSet = new Set<string>()
    for (const tx of duesTransactions) {
      monthSet.add(extractDuesMonth(tx.description, tx.transaction_date))
    }
    return Array.from(monthSet).sort()
  }, [duesTransactions])

  const filteredMonths = useMemo(() => {
    let months = allMonths
    if (startMonth) months = months.filter(m => m >= startMonth)
    if (endMonth) months = months.filter(m => m <= endMonth)
    return months
  }, [allMonths, startMonth, endMonth])

  const filteredMembers = useMemo(() => {
    if (!searchTerm.trim()) return members
    const term = searchTerm.toLowerCase()
    return members.filter(m => m.full_name.toLowerCase().includes(term))
  }, [members, searchTerm])

  const matrix: DuesMatrix = useMemo(() => {
    const rows: DuesMatrixRow[] = filteredMembers.map(member => {
      const cells: Record<string, DuesCell> = {}
      for (const month of filteredMonths) {
        const memberDues = duesLookup.get(member.id) ?? duesLookup.get(member.full_name.toLowerCase())
        if (memberDues && memberDues.has(month)) {
          const { amount, date } = memberDues.get(month)!
          cells[month] = { status: 'paid', amount, transactionDate: date }
        } else {
          cells[month] = { status: 'unpaid' }
        }
      }
      return { member, cells }
    })

    const summary: Record<string, { paid: number; unpaid: number }> = {}
    for (const month of filteredMonths) {
      let paid = 0, unpaid = 0
      for (const row of rows) {
        if (row.cells[month]?.status === 'paid') paid++
        else unpaid++
      }
      summary[month] = { paid, unpaid }
    }
    return { months: filteredMonths, rows, summary }
  }, [filteredMembers, filteredMonths, duesLookup])

  const formatMonth = (month: string) => {
    const [year, m] = month.split('-')
    return `T${parseInt(m)}/${year}`
  }

  if (allMonths.length === 0) {
    return (
      <div className="card" style={{ padding: 20 }}>
        <p style={{ color: 'var(--text-muted)' }}>Chưa có giao dịch hội phí nào.</p>
      </div>
    )
  }

  return (
    <div>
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
        <select value={startMonth} onChange={e => setStartMonth(e.target.value)} className="input" style={{ flex: '0 1 auto', width: 'auto', minWidth: 130 }}>
          <option value="">Từ tháng...</option>
          {allMonths.map(m => <option key={m} value={m}>{formatMonth(m)}</option>)}
        </select>
        <select value={endMonth} onChange={e => setEndMonth(e.target.value)} className="input" style={{ flex: '0 1 auto', width: 'auto', minWidth: 130 }}>
          <option value="">Đến tháng...</option>
          {allMonths.map(m => <option key={m} value={m}>{formatMonth(m)}</option>)}
        </select>
      </div>

      <div className="card" style={{ overflow: 'auto', padding: 0 }}>
        <table className="tbl">
          <thead>
            <tr>
              <th style={{ position: 'sticky', left: 0, background: 'var(--surface)', zIndex: 1 }}>Thành viên</th>
              {matrix.months.map(month => <th key={month} style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>{formatMonth(month)}</th>)}
            </tr>
          </thead>
          <tbody>
            {matrix.rows.map(row => (
              <tr key={row.member.id}>
                <td style={{ position: 'sticky', left: 0, background: 'var(--surface)', fontWeight: 500, whiteSpace: 'nowrap', zIndex: 1 }}>
                  {row.member.full_name}
                </td>
                {matrix.months.map(month => {
                  const cell = row.cells[month]
                  return (
                    <td key={month} style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                      {cell.status === 'paid' ? (
                        <span style={{ color: 'var(--win)' }}>
                          <div style={{ fontWeight: 600 }}>Đã đóng</div>
                          <div style={{ fontSize: 12 }}>{fmtVND(cell.amount!)}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{fmtDate(cell.transactionDate!)}</div>
                        </span>
                      ) : (
                        <span style={{ color: 'var(--loss)', fontWeight: 500 }}>Chưa đóng</span>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td style={{ position: 'sticky', left: 0, background: 'var(--surface)', fontWeight: 600, zIndex: 1 }}>Tổng kết</td>
              {matrix.months.map(month => {
                const s = matrix.summary[month]
                return (
                  <td key={month} style={{ textAlign: 'center', fontSize: 12 }}>
                    <div style={{ color: 'var(--win)' }}>{s.paid} đã đóng</div>
                    <div style={{ color: 'var(--loss)' }}>{s.unpaid} chưa đóng</div>
                  </td>
                )
              })}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}

// ============ ContributionsView Component ============

function ContributionsView({ transactions, members }: { transactions: Transaction[]; members: Profile[] }) {
  const [categoryFilter, setCategoryFilter] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [searchTerm, setSearchTerm] = useState('')

  const memberMap = useMemo(() => {
    const map = new Map<string, Profile>()
    for (const m of members) map.set(m.id, m)
    return map
  }, [members])

  const getPayerName = useCallback((tx: Transaction): string => {
    if (tx.paid_by) {
      const profile = memberMap.get(tx.paid_by)
      if (profile) return profile.full_name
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
  const isAdmin = profile?.role === 'ADMIN'

  // Tab state
  const [activeTab, setActiveTab] = useState<ReportTab>('report')

  // Filter state
  const [period, setPeriod] = useState<PeriodKey>('month')
  const [typeFilter, setTypeFilter] = useState<'all' | 'INCOME' | 'EXPENSE'>('all')
  const [categoryFilter, setCategoryFilter] = useState('all')

  // Data state
  const [allTransactions, setAllTransactions] = useState<Transaction[]>([])
  const [members, setMembers] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)

  // Selection state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  // Load data
  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      const [txData, memberData] = await Promise.all([
        getTransactions(),
        getMembers(),
      ])

      setAllTransactions(txData)
      setMembers(memberData)
    } catch {
      setError('Không thể tải dữ liệu báo cáo. Vui lòng thử lại.')
    } finally {
      setLoading(false)
    }
  }, [])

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
          <MonthlyDuesView transactions={allTransactions} members={members} />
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
                  <th>Mã GD</th>
                  <th>Ngày</th>
                  <th>Nội dung</th>
                  <th>Phân loại</th>
                  <th>Loại</th>
                  <th style={{ textAlign: 'right' }}>Số tiền</th>
                  <th>Người tạo</th>
                  {isAdmin && <th style={{ width: 100 }}></th>}
                </tr>
              </thead>
              <tbody>
                {paginatedTransactions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={isAdmin ? 9 : 7}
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
                        <td
                          className="tabular"
                          style={{
                            color: 'var(--text-faint)',
                            fontSize: 12,
                            fontFamily: 'ui-monospace, monospace',
                          }}
                        >
                          {t.id.slice(0, 8)}
                        </td>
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
                        <td style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                          {t.created_by.slice(0, 8)}
                        </td>
                        {isAdmin && (
                          <td>
                            <div style={{ display: 'flex', gap: 4 }}>
                              <button className="btn ghost sm icon">
                                <Icon name="eye" size={14} />
                              </button>
                              <button className="btn ghost sm icon">
                                <Icon name="edit" size={14} />
                              </button>
                              <button className="btn ghost sm icon">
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
      </div>
    </>
  )
}
