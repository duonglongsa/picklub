import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ReportPage from '../../pages/ReportPage'

const mocks = vi.hoisted(() => ({
  getTransactions: vi.fn(),
  getMonthlyDues: vi.fn(),
  saveMonthlyDue: vi.fn(),
}))

vi.mock('../../contexts/ClubContext', () => ({
  useClub: () => ({ activeClub: { club: { id: 'club-test' } }, isAdmin: false }),
}))
vi.mock('../../services/finance', () => ({
  ...mocks,
  deleteTransaction: vi.fn(),
  deleteReceiptFile: vi.fn(),
}))
vi.mock('../../services/leaderboard', () => ({
  getMembers: async () => [],
}))
vi.mock('../../components/AddTransactionModal', () => ({ AddTransactionModal: () => null }))

const tx = (date: string, description: string, amount: number) => ({
  id: date, transaction_date: date, description, amount,
  type: 'INCOME', category: 'Hội phí', club_id: 'club-test',
})

describe('Report ledger Vietnam calendar', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    mocks.getTransactions.mockResolvedValue([
      tx('2026-11-30', 'November boundary', 100000),
      tx('2026-12-24', 'Outside week', 50000),
      tx('2026-12-25', 'Week start', 70000),
      tx('2026-12-31', 'December boundary', 200000),
      tx('2027-01-01', 'January boundary', 300000),
      tx('2027-01-02', 'Future boundary', 400000),
    ])
  })
  afterEach(() => vi.useRealTimers())

  it('shows December dates only before Vietnam midnight', async () => {
    vi.setSystemTime(new Date('2026-12-31T16:55:00Z'))
    render(<ReportPage />)
    await screen.findByText('December boundary')
    expect(screen.queryByText('November boundary')).not.toBeInTheDocument()
    expect(screen.queryByText('January boundary')).not.toBeInTheDocument()
  })

  it('uses January 1 from midnight ICT for month, quarter and year', async () => {
    vi.setSystemTime(new Date('2026-12-31T17:05:00Z'))
    render(<ReportPage />)
    await screen.findByText('January boundary')
    for (const period of ['Tháng', 'Quý', 'Năm']) {
      fireEvent.click(screen.getByRole('button', { name: period }))
      expect(screen.getByText('January boundary')).toBeInTheDocument()
      expect(screen.queryByText('December boundary')).not.toBeInTheDocument()
      expect(screen.queryByText('Future boundary')).not.toBeInTheDocument()
      expect(screen.getByText('Tổng thu').closest('.stat-tile')).toHaveTextContent('300.000')
    }
  })

  it('preserves the inclusive seven-day lookback and unbounded custom filter', async () => {
    vi.setSystemTime(new Date('2026-12-31T17:05:00Z'))
    render(<ReportPage />)
    await screen.findByText('January boundary')
    fireEvent.click(screen.getByRole('button', { name: 'Tuần' }))
    expect(screen.getByText('Week start')).toBeInTheDocument()
    expect(screen.getByText('December boundary')).toBeInTheDocument()
    expect(screen.queryByText('Outside week')).not.toBeInTheDocument()
    expect(screen.queryByText('Future boundary')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Tùy chọn' }))
    expect(screen.getByText('November boundary')).toBeInTheDocument()
    expect(screen.getByText('Future boundary')).toBeInTheDocument()
  })

  it('refreshes a previously open report on focus after Vietnam midnight', async () => {
    vi.setSystemTime(new Date('2026-12-31T16:59:00Z'))
    render(<ReportPage />)
    await screen.findByText('December boundary')
    act(() => {
      vi.setSystemTime(new Date('2026-12-31T17:05:00Z'))
      window.dispatchEvent(new Event('focus'))
    })
    expect(screen.getByText('January boundary')).toBeInTheDocument()
    expect(screen.queryByText('December boundary')).not.toBeInTheDocument()
  })
})
