import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { StatTile } from '../components/StatTile'
import { Icon } from '../components/Icon'
import { AddTransactionModal } from '../components/AddTransactionModal'
import { NoClubPrompt } from '../components/NoClubPrompt'
import { getFinancialSummary, getTransactions } from '../services/finance'
import { fmtVND, fmtVNDShort, fmtDate } from '../utils/formatters'
import { useClub } from '../contexts/ClubContext'
import type { FinancialSummary } from '../services/finance'
import type { Transaction } from '../lib/database.types'

// ============ Category colors ============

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

// ============ Bar Chart (div-based) ============

interface BarChartItem {
  label: string
  income: number
  expense: number
}

function BarChart({ data }: { data: BarChartItem[] }) {
  const max = Math.max(...data.flatMap((d) => [d.income, d.expense]), 1)

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${data.length}, 1fr)`,
        gap: 14,
        alignItems: 'end',
        height: 220,
        paddingTop: 20,
      }}
    >
      {data.map((d, i) => (
        <div
          key={i}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 6,
            height: '100%',
          }}
        >
          <div
            style={{
              display: 'flex',
              gap: 4,
              alignItems: 'flex-end',
              flex: 1,
              width: '100%',
              justifyContent: 'center',
            }}
          >
            <div
              title={`Thu: ${fmtVND(d.income)}`}
              style={{
                width: '40%',
                maxWidth: 28,
                height: `${(d.income / max) * 100}%`,
                background: 'linear-gradient(180deg, var(--win), oklch(0.50 0.16 150))',
                borderRadius: '5px 5px 0 0',
                minHeight: d.income > 0 ? 4 : 0,
              }}
            />
            <div
              title={`Chi: ${fmtVND(d.expense)}`}
              style={{
                width: '40%',
                maxWidth: 28,
                height: `${(d.expense / max) * 100}%`,
                background: 'linear-gradient(180deg, var(--loss), oklch(0.50 0.18 25))',
                borderRadius: '5px 5px 0 0',
                minHeight: d.expense > 0 ? 4 : 0,
              }}
            />
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>
            {d.label}
          </div>
        </div>
      ))}
    </div>
  )
}

// ============ Donut Chart (SVG-based) ============

interface DonutItem {
  label: string
  value: number
  color: string
}

function DonutChart({ data, total }: { data: DonutItem[]; total: number }) {
  const r = 70
  const cx = 100
  const cy = 100
  let acc = 0

  const arcs = data.map((d) => {
    const frac = total > 0 ? d.value / total : 0
    const start = acc
    acc += frac
    const end = acc
    const a1 = start * Math.PI * 2 - Math.PI / 2
    const a2 = end * Math.PI * 2 - Math.PI / 2
    const x1 = cx + r * Math.cos(a1)
    const y1 = cy + r * Math.sin(a1)
    const x2 = cx + r * Math.cos(a2)
    const y2 = cy + r * Math.sin(a2)
    const large = end - start > 0.5 ? 1 : 0
    return {
      ...d,
      frac,
      d: `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`,
    }
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center' }}>
      <div style={{ position: 'relative', width: 200, height: 200 }}>
        <svg viewBox="0 0 200 200" width="200" height="200">
          {arcs.map((a, i) => (
            <path key={i} d={a.d} fill={a.color} />
          ))}
          <circle cx={cx} cy={cy} r={42} fill="var(--surface)" />
        </svg>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              fontSize: 11,
              color: 'var(--text-faint)',
              fontWeight: 600,
              textTransform: 'uppercase',
            }}
          >
            Tổng chi
          </div>
          <div
            className="tabular"
            style={{ fontFamily: 'Bricolage Grotesque', fontWeight: 600, fontSize: 18 }}
          >
            {fmtVNDShort(total)}
          </div>
        </div>
      </div>
      <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 6 }}>
        {arcs.map((a, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: 3,
                background: a.color,
                flexShrink: 0,
              }}
            />
            <span style={{ flex: 1, color: 'var(--text-muted)' }}>{a.label}</span>
            <span className="tabular" style={{ fontWeight: 600 }}>
              {Math.round(a.frac * 100)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ============ Helpers ============

function buildMonthlyData(transactions: Transaction[]): BarChartItem[] {
  const monthly: Record<string, { income: number; expense: number }> = {}

  transactions.forEach((t) => {
    const m = t.transaction_date.slice(0, 7) // "YYYY-MM"
    if (!monthly[m]) monthly[m] = { income: 0, expense: 0 }
    if (t.type === 'INCOME') {
      monthly[m].income += t.amount
    } else {
      monthly[m].expense += t.amount
    }
  })

  const months = Object.keys(monthly).sort()
  const last6 = months.slice(-6)

  return last6.map((m) => ({
    label: m.slice(5) + '/' + m.slice(2, 4),
    income: monthly[m].income,
    expense: monthly[m].expense,
  }))
}

function buildCategoryData(transactions: Transaction[]): { items: DonutItem[]; total: number } {
  const expenseByCat: Record<string, number> = {}

  transactions
    .filter((t) => t.type === 'EXPENSE')
    .forEach((t) => {
      const cat = t.category || 'Khác'
      expenseByCat[cat] = (expenseByCat[cat] || 0) + t.amount
    })

  const sorted = Object.entries(expenseByCat).sort((a, b) => b[1] - a[1])
  const total = sorted.reduce((s, [, v]) => s + v, 0)

  const items: DonutItem[] = sorted.map(([cat, val]) => ({
    label: cat,
    value: val,
    color: getCategoryColor(cat),
  }))

  return { items, total }
}

// ============ Finance Page ============

export default function FinancePage() {
  const navigate = useNavigate()
  const { activeClub, isAdmin } = useClub()

  const [summary, setSummary] = useState<FinancialSummary | null>(null)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showAddModal, setShowAddModal] = useState(false)

  const clubId = activeClub?.club.id

  const loadData = useCallback(async () => {
    if (!clubId) return
    try {
      setLoading(true)
      setError(null)

      const [summaryData, txData] = await Promise.all([
        getFinancialSummary(clubId),
        getTransactions(clubId),
      ])

      setSummary(summaryData)
      setTransactions(txData)
    } catch (err) {
      setError('Không thể tải dữ liệu tài chính. Vui lòng thử lại.')
    } finally {
      setLoading(false)
    }
  }, [clubId])

  useEffect(() => {
    loadData()
  }, [loadData])

  if (!activeClub) {
    return (
      <>
        <PageHeader title="Quản lý Thu-Chi" />
        <div className="page-body">
          <NoClubPrompt />
        </div>
      </>
    )
  }

  // Derived data
  const balance = summary?.balance ?? 0
  const totalIncome = summary?.total_income ?? 0
  const totalExpense = summary?.total_expense ?? 0
  const incomeCount = transactions.filter((t) => t.type === 'INCOME').length
  const expenseCount = transactions.filter((t) => t.type === 'EXPENSE').length

  const barData = buildMonthlyData(transactions)
  const { items: donutData, total: donutTotal } = buildCategoryData(transactions)

  const recentTx = transactions.slice(0, 6)

  if (loading) {
    return (
      <>
        <PageHeader title="Quản lý Thu-Chi" sub="Đang tải..." />
        <div className="page-body" style={{ textAlign: 'center', padding: '60px 28px' }}>
          <p style={{ color: 'var(--text-muted)' }}>Đang tải dữ liệu tài chính...</p>
        </div>
      </>
    )
  }

  if (error) {
    return (
      <>
        <PageHeader title="Quản lý Thu-Chi" sub="Lỗi" />
        <div className="page-body" style={{ textAlign: 'center', padding: '60px 28px' }}>
          <p style={{ color: 'var(--loss)' }}>{error}</p>
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Quản lý Thu-Chi"
        sub="Tài chính CLB · Cập nhật theo thời gian thực"
        actions={
          <>
            <button className="btn">
              <Icon name="download" size={14} /> Xuất Excel
            </button>
            {isAdmin && (
              <button className="btn primary" onClick={() => setShowAddModal(true)}>
                <Icon name="plus-circle" size={16} /> Thêm giao dịch
              </button>
            )}
          </>
        }
      />
      <div className="page-body">
        {/* Big stat tiles */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 14,
            marginBottom: 20,
          }}
        >
          <StatTile
            label="Số dư hiện tại"
            value={
              <span className="tabular" style={{ fontSize: 32 }}>
                {fmtVND(balance)}
              </span>
            }
            trend={
              balance < 0 ? (
                <>
                  <Icon name="arrow-down" size={12} /> {fmtVNDShort(Math.abs(balance))} âm quỹ
                </>
              ) : (
                <>
                  <Icon name="arrow-up" size={12} /> +{fmtVNDShort(Math.abs(balance))} tổng cộng
                </>
              )
            }
            accent
            negative={balance < 0}
          >
            <div
              style={{
                position: 'absolute',
                right: -30,
                bottom: -30,
                width: 140,
                height: 140,
                borderRadius: '50%',
                background: 'rgba(255,255,255,0.06)',
              }}
            />
          </StatTile>

          <StatTile
            label={
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: 'var(--win)',
                  }}
                />
                Tổng thu
              </span>
            }
            value={
              <span className="tabular" style={{ color: 'var(--win)' }}>
                {fmtVND(totalIncome)}
              </span>
            }
          >
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {incomeCount} giao dịch
            </div>
          </StatTile>

          <StatTile
            label={
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: 'var(--loss)',
                  }}
                />
                Tổng chi
              </span>
            }
            value={
              <span className="tabular" style={{ color: 'var(--loss)' }}>
                {fmtVND(totalExpense)}
              </span>
            }
          >
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {expenseCount} giao dịch
            </div>
          </StatTile>
        </div>

        {/* Charts row: Bar chart + Donut chart */}
        <div className="grid-charts">
          {/* Bar chart */}
          <div className="card">
            <div className="card-head">
              <h3>Thu - Chi 6 tháng gần nhất</h3>
              <div
                style={{
                  display: 'flex',
                  gap: 14,
                  fontSize: 12,
                  color: 'var(--text-muted)',
                  alignItems: 'center',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <span
                    style={{ width: 10, height: 10, borderRadius: 3, background: 'var(--win)' }}
                  />
                  Thu
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <span
                    style={{ width: 10, height: 10, borderRadius: 3, background: 'var(--loss)' }}
                  />
                  Chi
                </span>
              </div>
            </div>
            {barData.length > 0 ? (
              <BarChart data={barData} />
            ) : (
              <div
                style={{
                  height: 220,
                  display: 'grid',
                  placeItems: 'center',
                  color: 'var(--text-faint)',
                  fontSize: 13,
                }}
              >
                Chưa có dữ liệu giao dịch
              </div>
            )}
          </div>

          {/* Donut chart */}
          <div className="card">
            <div className="card-head">
              <h3>Phân bổ chi tiêu</h3>
            </div>
            {donutData.length > 0 ? (
              <DonutChart data={donutData} total={donutTotal} />
            ) : (
              <div
                style={{
                  height: 200,
                  display: 'grid',
                  placeItems: 'center',
                  color: 'var(--text-faint)',
                  fontSize: 13,
                }}
              >
                Chưa có khoản chi
              </div>
            )}
          </div>
        </div>

        {/* Recent transactions table */}
        <div className="card" style={{ marginTop: 16, padding: 0 }}>
          <div
            style={{
              padding: '14px 16px',
              borderBottom: '1px solid var(--border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <h3 style={{ fontSize: 15 }}>Giao dịch gần nhất</h3>
            <button className="btn sm" onClick={() => navigate('/report')}>
              Xem tất cả →
            </button>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>Ngày</th>
                  <th>Nội dung</th>
                  <th>Phân loại</th>
                  <th style={{ textAlign: 'right' }}>Số tiền</th>
                  <th style={{ width: 60 }}></th>
                </tr>
              </thead>
              <tbody>
                {recentTx.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-faint)' }}>
                      Chưa có giao dịch nào
                    </td>
                  </tr>
                ) : (
                  recentTx.map((t) => {
                    const catColor = getCategoryColor(t.category)
                    return (
                      <tr key={t.id}>
                        <td
                          className="tabular"
                          style={{ color: 'var(--text-muted)', fontSize: 13 }}
                        >
                          {fmtDate(t.transaction_date)}
                        </td>
                        <td>
                          <div style={{ fontWeight: 500, fontSize: 14 }}>{t.description}</div>
                        </td>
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
                        <td
                          className="tabular"
                          style={{
                            textAlign: 'right',
                            fontWeight: 700,
                            color: t.type === 'INCOME' ? 'var(--win)' : 'var(--loss)',
                          }}
                        >
                          {t.type === 'INCOME' ? '+' : '-'}
                          {fmtVND(t.amount)}
                        </td>
                        <td>
                          <button className="btn ghost sm icon">
                            <Icon name="eye" size={14} />
                          </button>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Add Transaction Modal */}
        <AddTransactionModal
          open={showAddModal}
          onClose={() => setShowAddModal(false)}
          onSuccess={loadData}
          clubId={clubId!}
        />
      </div>
    </>
  )
}