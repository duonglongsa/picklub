import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ReportPage from '../../pages/ReportPage'

const mocks = vi.hoisted(() => ({
  getMonthlyDues: vi.fn(),
  getTransactions: vi.fn(),
  saveMonthlyDue: vi.fn(),
}))

vi.mock('../../contexts/ClubContext', () => ({
  useClub: () => ({ activeClub: { club: { id: 'club-a' } }, isAdmin: true }),
}))

vi.mock('../../services/finance', () => ({
  ...mocks,
  deleteTransaction: vi.fn(),
  deleteReceiptFile: vi.fn(),
}))

vi.mock('../../services/leaderboard', () => ({
  getMembers: async () => [{ user_id: 'member-a', full_name: 'Thành viên A', joined_at: '2026-03-01' }],
}))

vi.mock('../../components/AddTransactionModal', () => ({ AddTransactionModal: () => null }))

const openDues = async () => {
  render(<ReportPage />)
  fireEvent.click(await screen.findByRole('button', { name: 'Quỹ tháng' }))
}

describe('Monthly dues', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getMonthlyDues.mockResolvedValue([])
    mocks.getTransactions.mockResolvedValue([])
    mocks.saveMonthlyDue.mockImplementation(async params => ({
      id: 'due-a',
      user_id: params.userId,
      month: params.month,
      status: params.status,
      transaction_id: params.status === 'paid' ? 'tx-a' : null,
    }))
  })

  it('allows exemption directly without creating a payment', async () => {
    await openDues()
    fireEvent.click(await screen.findByRole('button', { name: /Thành viên A.*Chưa đóng/ }))
    fireEvent.change(screen.getByLabelText('Trạng thái'), { target: { value: 'exempt' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }))
    await screen.findByRole('button', { name: /Thành viên A.*Không tham gia/ })
    expect(mocks.saveMonthlyDue).toHaveBeenCalledWith(expect.objectContaining({
      status: 'exempt', amount: undefined, transactionId: undefined,
    }))
  })

  it('uses the amount and date entered by the admin and refreshes the ledger', async () => {
    await openDues()
    fireEvent.click(await screen.findByRole('button', { name: /Thành viên A.*Chưa đóng/ }))
    fireEvent.change(screen.getByLabelText('Trạng thái'), { target: { value: 'paid' } })
    fireEvent.change(screen.getByLabelText('Số tiền (₫)'), { target: { value: '120000' } })
    fireEvent.change(screen.getByLabelText('Ngày thu'), { target: { value: '2026-12-15' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(mocks.getTransactions).toHaveBeenCalledTimes(2))
    expect(mocks.saveMonthlyDue).toHaveBeenCalledWith(expect.objectContaining({
      status: 'paid', amount: 120000, date: '2026-12-15',
    }))
  })

  it('shows the read failure instead of presenting unpaid states', async () => {
    mocks.getMonthlyDues.mockRejectedValueOnce(new Error('offline'))
    await openDues()
    expect(await screen.findByRole('alert')).toHaveTextContent('Không thể tải dữ liệu quỹ tháng')
    expect(screen.queryByRole('button', { name: /Thành viên A.*Chưa đóng/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    await screen.findByRole('button', { name: /Thành viên A.*Chưa đóng/ })
  })
})
