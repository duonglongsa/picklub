import { useState, useEffect, useCallback, useMemo } from 'react'
import { PageHeader } from '../components/PageHeader'
import { getTransactions } from '../services/finance'
import { getMembers } from '../services/leaderboard'
import { parseDescription, extractDuesMonth } from '../utils/descriptionParser'
import { fmtVND, fmtDate } from '../utils/formatters'
import { useClub } from '../contexts/ClubContext'
import type { Transaction, Profile } from '../lib/database.types'

// ============ Types ============

type LookupTab = 'dues' | 'contributions'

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

interface MonthlyDuesViewProps {
  transactions: Transaction[]
  members: Profile[]
}

// ============ MonthlyDuesView Component ============

function MonthlyDuesView({ transactions, members }: MonthlyDuesViewProps) {
  const [startMonth, setStartMonth] = useState('')
  const [endMonth, setEndMonth] = useState('')
  const [searchTerm, setSearchTerm] = useState('')

  // Filter to only dues transactions
  const duesTransactions = useMemo(
    () => transactions.filter(t => t.category === 'Hội phí' && t.type === 'INCOME'),
    [transactions]
  )

  // Build lookup map: memberId -> month -> { amount, date }
  // Uses paid_by (profile ID) when available, falls back to description parsing
  const duesLookup = useMemo(() => {
    const map = new Map<string, Map<string, { amount: number; date: string }>>()
    for (const tx of duesTransactions) {
      const month = extractDuesMonth(tx.description, tx.transaction_date)
      // Use paid_by ID as key if available, otherwise fall back to parsed name
      const key = tx.paid_by ?? parseDescription(tx.description).memberName.toLowerCase()

      if (!map.has(key)) {
        map.set(key, new Map())
      }
      map.get(key)!.set(month, {
        amount: tx.amount,
        date: tx.transaction_date,
      })
    }
    return map
  }, [duesTransactions])

  // Determine all available months from transactions
  const allMonths = useMemo(() => {
    const monthSet = new Set<string>()
    for (const tx of duesTransactions) {
      const month = extractDuesMonth(tx.description, tx.transaction_date)
      monthSet.add(month)
    }
    const sorted = Array.from(monthSet).sort()
    return sorted
  }, [duesTransactions])

  // Apply month range filter
  const filteredMonths = useMemo(() => {
    let months = allMonths
    if (startMonth) {
      months = months.filter(m => m >= startMonth)
    }
    if (endMonth) {
      months = months.filter(m => m <= endMonth)
    }
    return months
  }, [allMonths, startMonth, endMonth])

  // Filter members by search term
  const filteredMembers = useMemo(() => {
    if (!searchTerm.trim()) return members
    const term = searchTerm.toLowerCase()
    return members.filter(m => m.full_name.toLowerCase().includes(term))
  }, [members, searchTerm])

  // Build the matrix
  const matrix: DuesMatrix = useMemo(() => {
    const rows: DuesMatrixRow[] = filteredMembers.map(member => {
      const cells: Record<string, DuesCell> = {}

      for (const month of filteredMonths) {
        // Check by member ID first, then fall back to name-based lookup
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

    // Compute summary
    const summary: Record<string, { paid: number; unpaid: number }> = {}
    for (const month of filteredMonths) {
      let paid = 0
      let unpaid = 0
      for (const row of rows) {
        if (row.cells[month]?.status === 'paid') {
          paid++
        } else {
          unpaid++
        }
      }
      summary[month] = { paid, unpaid }
    }

    return { months: filteredMonths, rows, summary }
  }, [filteredMembers, filteredMonths, duesLookup])

  // Format month for display: "2026-04" -> "T4/2026"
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
      {/* Filters */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <input
          type="text"
          placeholder="Tìm thành viên..."
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
          style={{
            padding: '8px 12px',
            borderRadius: 8,
            border: '1px solid var(--border)',
            background: 'var(--surface)',
            color: 'var(--text)',
            fontSize: 14,
            minWidth: 180,
          }}
        />
        <select
          value={startMonth}
          onChange={e => setStartMonth(e.target.value)}
          style={{
            padding: '8px 12px',
            borderRadius: 8,
            border: '1px solid var(--border)',
            background: 'var(--surface)',
            color: 'var(--text)',
            fontSize: 14,
          }}
        >
          <option value="">Từ tháng...</option>
          {allMonths.map(m => (
            <option key={m} value={m}>{formatMonth(m)}</option>
          ))}
        </select>
        <select
          value={endMonth}
          onChange={e => setEndMonth(e.target.value)}
          style={{
            padding: '8px 12px',
            borderRadius: 8,
            border: '1px solid var(--border)',
            background: 'var(--surface)',
            color: 'var(--text)',
            fontSize: 14,
          }}
        >
          <option value="">Đến tháng...</option>
          {allMonths.map(m => (
            <option key={m} value={m}>{formatMonth(m)}</option>
          ))}
        </select>
      </div>

      {/* Matrix table */}
      <div className="card" style={{ overflow: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr>
              <th style={{
                position: 'sticky',
                left: 0,
                background: 'var(--surface)',
                padding: '10px 12px',
                textAlign: 'left',
                borderBottom: '2px solid var(--border)',
                whiteSpace: 'nowrap',
                zIndex: 1,
              }}>
                Thành viên
              </th>
              {matrix.months.map(month => (
                <th key={month} style={{
                  padding: '10px 12px',
                  textAlign: 'center',
                  borderBottom: '2px solid var(--border)',
                  whiteSpace: 'nowrap',
                }}>
                  {formatMonth(month)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.rows.map(row => (
              <tr key={row.member.id}>
                <td style={{
                  position: 'sticky',
                  left: 0,
                  background: 'var(--surface)',
                  padding: '8px 12px',
                  borderBottom: '1px solid var(--border)',
                  whiteSpace: 'nowrap',
                  fontWeight: 500,
                  zIndex: 1,
                }}>
                  {row.member.full_name}
                </td>
                {matrix.months.map(month => {
                  const cell = row.cells[month]
                  return (
                    <td key={month} style={{
                      padding: '8px 12px',
                      textAlign: 'center',
                      borderBottom: '1px solid var(--border)',
                      whiteSpace: 'nowrap',
                    }}>
                      {cell.status === 'paid' ? (
                        <span style={{ color: 'var(--win)' }}>
                          <div style={{ fontWeight: 600 }}>Đã đóng</div>
                          <div style={{ fontSize: 12 }}>{fmtVND(cell.amount!)}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            {fmtDate(cell.transactionDate!)}
                          </div>
                        </span>
                      ) : (
                        <span style={{ color: 'var(--loss)', fontWeight: 500 }}>
                          Chưa đóng
                        </span>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr style={{ background: 'var(--bg-soft)' }}>
              <td style={{
                position: 'sticky',
                left: 0,
                background: 'var(--bg-soft)',
                padding: '8px 12px',
                fontWeight: 600,
                borderTop: '2px solid var(--border)',
                zIndex: 1,
              }}>
                Tổng kết
              </td>
              {matrix.months.map(month => {
                const s = matrix.summary[month]
                return (
                  <td key={month} style={{
                    padding: '8px 12px',
                    textAlign: 'center',
                    borderTop: '2px solid var(--border)',
                    fontSize: 12,
                  }}>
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

interface ContributionsViewProps {
  transactions: Transaction[]
  members: Profile[]
}

function ContributionsView({ transactions, members }: ContributionsViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<string>('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [searchTerm, setSearchTerm] = useState('')

  // Build member lookup by ID
  const memberMap = useMemo(() => {
    const map = new Map<string, Profile>()
    for (const m of members) {
      map.set(m.id, m)
    }
    return map
  }, [members])

  // Get payer name: use paid_by to look up profile, fall back to description parsing
  const getPayerName = useCallback((tx: Transaction): string => {
    if (tx.paid_by) {
      const profile = memberMap.get(tx.paid_by)
      if (profile) return profile.full_name
    }
    return parseDescription(tx.description).memberName
  }, [memberMap])

  // Filter to non-dues INCOME transactions
  const contributions = useMemo(
    () => transactions.filter(t => t.type === 'INCOME' && t.category !== 'Hội phí'),
    [transactions]
  )

  // Apply additional filters and sort
  const filteredContributions = useMemo(() => {
    let result = contributions

    if (categoryFilter) {
      result = result.filter(t => t.category === categoryFilter)
    }

    if (startDate) {
      result = result.filter(t => t.transaction_date >= startDate)
    }

    if (endDate) {
      result = result.filter(t => t.transaction_date <= endDate)
    }

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase()
      result = result.filter(t => {
        const payerName = getPayerName(t)
        return payerName.toLowerCase().includes(term)
      })
    }

    // Sort by transaction_date descending
    result = [...result].sort((a, b) => b.transaction_date.localeCompare(a.transaction_date))

    return result
  }, [contributions, categoryFilter, startDate, endDate, searchTerm])

  // Total amount for current filter
  const totalAmount = useMemo(
    () => filteredContributions.reduce((sum, t) => sum + t.amount, 0),
    [filteredContributions]
  )

  return (
    <div>
      {/* Filters */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <input
          type="text"
          placeholder="Tìm người đóng góp..."
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
          style={{
            padding: '8px 12px',
            borderRadius: 8,
            border: '1px solid var(--border)',
            background: 'var(--surface)',
            color: 'var(--text)',
            fontSize: 14,
            minWidth: 180,
          }}
        />
        <select
          value={categoryFilter}
          onChange={e => setCategoryFilter(e.target.value)}
          style={{
            padding: '8px 12px',
            borderRadius: 8,
            border: '1px solid var(--border)',
            background: 'var(--surface)',
            color: 'var(--text)',
            fontSize: 14,
          }}
        >
          <option value="">Tất cả danh mục</option>
          <option value="Mạnh thường quân">Mạnh thường quân</option>
          <option value="Khác">Khác</option>
        </select>
        <input
          type="date"
          value={startDate}
          onChange={e => setStartDate(e.target.value)}
          placeholder="Từ ngày"
          style={{
            padding: '8px 12px',
            borderRadius: 8,
            border: '1px solid var(--border)',
            background: 'var(--surface)',
            color: 'var(--text)',
            fontSize: 14,
          }}
        />
        <input
          type="date"
          value={endDate}
          onChange={e => setEndDate(e.target.value)}
          placeholder="Đến ngày"
          style={{
            padding: '8px 12px',
            borderRadius: 8,
            border: '1px solid var(--border)',
            background: 'var(--surface)',
            color: 'var(--text)',
            fontSize: 14,
          }}
        />
      </div>

      {/* Total */}
      <div style={{ marginBottom: 16, fontWeight: 600, fontSize: 15 }}>
        Tổng đóng góp: <span style={{ color: 'var(--win)' }}>{fmtVND(totalAmount)}</span>
        <span style={{ color: 'var(--text-muted)', fontWeight: 400, fontSize: 13, marginLeft: 8 }}>
          ({filteredContributions.length} giao dịch)
        </span>
      </div>

      {/* Contributions list */}
      {filteredContributions.length === 0 ? (
        <div className="card" style={{ padding: 20 }}>
          <p style={{ color: 'var(--text-muted)' }}>Không tìm thấy giao dịch</p>
        </div>
      ) : (
        <div className="card" style={{ overflow: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr>
                <th style={{
                  padding: '10px 12px',
                  textAlign: 'left',
                  borderBottom: '2px solid var(--border)',
                  whiteSpace: 'nowrap',
                }}>
                  Người đóng góp
                </th>
                <th style={{
                  padding: '10px 12px',
                  textAlign: 'left',
                  borderBottom: '2px solid var(--border)',
                  whiteSpace: 'nowrap',
                }}>
                  Ngày
                </th>
                <th style={{
                  padding: '10px 12px',
                  textAlign: 'left',
                  borderBottom: '2px solid var(--border)',
                  whiteSpace: 'nowrap',
                }}>
                  Nội dung
                </th>
                <th style={{
                  padding: '10px 12px',
                  textAlign: 'right',
                  borderBottom: '2px solid var(--border)',
                  whiteSpace: 'nowrap',
                }}>
                  Số tiền
                </th>
                <th style={{
                  padding: '10px 12px',
                  textAlign: 'left',
                  borderBottom: '2px solid var(--border)',
                  whiteSpace: 'nowrap',
                }}>
                  Danh mục
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredContributions.map(tx => {
                const payerName = getPayerName(tx)
                const { content } = parseDescription(tx.description)
                return (
                  <tr key={tx.id}>
                    <td style={{
                      padding: '8px 12px',
                      borderBottom: '1px solid var(--border)',
                      whiteSpace: 'nowrap',
                      fontWeight: 500,
                    }}>
                      {payerName}
                    </td>
                    <td style={{
                      padding: '8px 12px',
                      borderBottom: '1px solid var(--border)',
                      whiteSpace: 'nowrap',
                      color: 'var(--text-muted)',
                    }}>
                      {fmtDate(tx.transaction_date)}
                    </td>
                    <td style={{
                      padding: '8px 12px',
                      borderBottom: '1px solid var(--border)',
                    }}>
                      {content || tx.description}
                    </td>
                    <td style={{
                      padding: '8px 12px',
                      borderBottom: '1px solid var(--border)',
                      textAlign: 'right',
                      whiteSpace: 'nowrap',
                      fontWeight: 600,
                      color: 'var(--win)',
                    }}>
                      {fmtVND(tx.amount)}
                    </td>
                    <td style={{
                      padding: '8px 12px',
                      borderBottom: '1px solid var(--border)',
                      whiteSpace: 'nowrap',
                      color: 'var(--text-muted)',
                    }}>
                      {tx.category || '—'}
                    </td>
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

// ============ Transaction Lookup Page ============

export default function TransactionLookupPage() {
  const { activeClub } = useClub()
  const clubId = activeClub?.club.id ?? ''

  const [activeTab, setActiveTab] = useState<LookupTab>('dues')
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [members, setMembers] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    if (!clubId) return
    try {
      setLoading(true)
      setError(null)

      const [txData, memberData] = await Promise.all([
        getTransactions(clubId),
        getMembers(clubId),
      ])

      setTransactions(txData)
      setMembers(memberData.map(m => ({ id: m.user_id, full_name: m.full_name, email: m.email, role: m.role, elo_rating: m.elo_rating, created_at: m.joined_at, updated_at: m.joined_at }) as Profile))
    } catch {
      setError('Không thể tải dữ liệu. Vui lòng thử lại.')
    } finally {
      setLoading(false)
    }
  }, [clubId])

  useEffect(() => {
    loadData()
  }, [loadData])

  if (loading) {
    return (
      <>
        <PageHeader title="Tra soát giao dịch" sub="Đang tải..." />
        <div className="page-body" style={{ textAlign: 'center', padding: '60px 28px' }}>
          <p style={{ color: 'var(--text-muted)' }}>Đang tải dữ liệu...</p>
        </div>
      </>
    )
  }

  if (error) {
    return (
      <>
        <PageHeader title="Tra soát giao dịch" sub="Lỗi" />
        <div className="page-body" style={{ textAlign: 'center', padding: '60px 28px' }}>
          <p style={{ color: 'var(--loss)' }}>{error}</p>
          <button className="btn primary" onClick={loadData} style={{ marginTop: 12 }}>
            Thử lại
          </button>
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader title="Tra soát giao dịch" sub="Kiểm tra giao dịch theo thành viên" />
      <div className="page-body">
        {/* Tab navigation */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <button
            className={`btn${activeTab === 'dues' ? ' primary' : ''}`}
            onClick={() => setActiveTab('dues')}
          >
            Quỹ tháng
          </button>
          <button
            className={`btn${activeTab === 'contributions' ? ' primary' : ''}`}
            onClick={() => setActiveTab('contributions')}
          >
            Đóng góp khác
          </button>
        </div>

        {/* Active view */}
        {activeTab === 'dues' && (
          <MonthlyDuesView transactions={transactions} members={members} />
        )}

        {activeTab === 'contributions' && (
          <ContributionsView transactions={transactions} members={members} />
        )}
      </div>
    </>
  )
}
