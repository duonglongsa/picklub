import { supabase } from '../lib/supabase'
import type { Transaction, TxType, MonthlyDue, DuesStatus } from '../lib/database.types'

// ============ Types ============

export interface CreateTransactionParams {
  description: string
  amount: number
  type: 'INCOME' | 'EXPENSE'
  category: string
  transaction_date: string
  paid_by?: string | null
  receipt_url?: string | null
}

export interface TransactionFilters {
  type?: 'INCOME' | 'EXPENSE'
  from_date?: string
  to_date?: string
}

export interface FinancialSummary {
  total_income: number
  total_expense: number
  balance: number
  transaction_count: number
}

// ============ Finance Service ============

/**
 * Tạo giao dịch mới (Admin only — enforced by RLS).
 * Insert vào transactions table với created_by = current user.
 */
export async function createTransaction(
  params: CreateTransactionParams & { clubId: string }
): Promise<Transaction> {
  // Get current user ID for created_by field
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError) throw authError
  if (!user) throw new Error('Not authenticated')

  const { data, error } = await supabase
    .from('transactions')
    .insert({
      description: params.description,
      amount: params.amount,
      type: params.type as TxType,
      category: params.category,
      transaction_date: params.transaction_date,
      created_by: user.id,
      paid_by: params.paid_by ?? null,
      receipt_url: params.receipt_url ?? null,
      club_id: params.clubId,
    })
    .select()
    .single()

  if (error) throw error
  return data
}

/**
 * Lấy danh sách giao dịch với filters (type, date range).
 * Ordered by transaction_date DESC.
 * Admin only — enforced by RLS.
 */
export async function getTransactions(
  clubId: string,
  filters?: TransactionFilters
): Promise<Transaction[]> {
  let query = supabase
    .from('transactions')
    .select('*')
    .eq('club_id', clubId)
    .order('transaction_date', { ascending: false })

  if (filters?.type) {
    query = query.eq('type', filters.type)
  }

  if (filters?.from_date) {
    query = query.gte('transaction_date', filters.from_date)
  }

  if (filters?.to_date) {
    query = query.lte('transaction_date', filters.to_date)
  }

  const { data, error } = await query

  if (error) throw error
  return data ?? []
}

/**
 * Lấy tổng hợp tài chính bằng cách gọi database function `get_financial_summary`.
 * Hỗ trợ filter theo date range (optional).
 * Admin only — enforced by RLS (SECURITY INVOKER).
 */
export async function getFinancialSummary(
  clubId: string,
  fromDate?: string,
  toDate?: string
): Promise<FinancialSummary> {
  const { data, error } = await supabase.rpc('get_financial_summary', {
    p_club_id: clubId,
    p_from_date: fromDate ?? null,
    p_to_date: toDate ?? null,
  })

  if (error) throw error

  // The RPC returns JSON — parse if needed
  const result = typeof data === 'string' ? JSON.parse(data) : data

  return {
    total_income: result.total_income,
    total_expense: result.total_expense,
    balance: result.balance,
    transaction_count: result.transaction_count,
  }
}


// ============ Monthly Dues Service ============

export type MonthlyDueWithProfile = MonthlyDue & { profiles: { full_name: string } | null }

export async function getMonthlyDues(clubId: string, from: string, to: string): Promise<MonthlyDueWithProfile[]> {
  const { data, error } = await supabase
    .from('monthly_dues')
    .select('*, profiles!monthly_dues_user_id_fkey(full_name)')
    .eq('club_id', clubId)
    .gte('month', from)
    .lte('month', to)
    .order('month')
    .order('id')
  if (error) throw error
  return data ?? []
}

export async function saveMonthlyDue(params: {
  clubId: string
  userId: string
  month: string
  status: DuesStatus
  current: MonthlyDue | undefined
  transactionId?: string
  amount?: number
  date?: string
  deleteLinked?: boolean
}): Promise<MonthlyDue> {
  const { data, error } = await supabase.rpc('save_monthly_due', {
    p_club_id: params.clubId,
    p_user_id: params.userId,
    p_month: params.month,
    p_status: params.status,
    p_expected_status: params.current?.status ?? 'unpaid',
    p_expected_transaction_id: params.current?.transaction_id ?? null,
    p_transaction_id: params.transactionId ?? null,
    p_amount: params.amount ?? null,
    p_transaction_date: params.date ?? null,
    p_delete_transaction: params.deleteLinked ?? false,
  })
  if (error) throw error
  return data
}

/**
 * Xóa một giao dịch theo ID.
 * Admin only — enforced by RLS.
 */
export async function deleteTransaction(transactionId: string): Promise<void> {
  // First get the transaction to check for receipt
  const { data: tx } = await supabase
    .from('transactions')
    .select('receipt_url')
    .eq('id', transactionId)
    .single()

  const { error } = await supabase
    .from('transactions')
    .delete()
    .eq('id', transactionId)
    .select('id')
    .single()

  if (error?.code === '23503') {
    throw new Error('Giao dịch đang gắn với Quỹ tháng. Hãy hủy xác nhận trong Quỹ tháng trước.')
  }
  if (error) throw error

  if (tx?.receipt_url) await deleteReceiptFile(tx.receipt_url)
}

/**
 * Cập nhật giao dịch theo ID.
 * Admin only — enforced by RLS.
 */
export interface UpdateTransactionParams {
  description?: string
  amount?: number
  type?: 'INCOME' | 'EXPENSE'
  category?: string
  transaction_date?: string
  paid_by?: string | null
  receipt_url?: string | null
}

export async function updateTransaction(
  transactionId: string,
  params: UpdateTransactionParams
): Promise<Transaction> {
  const { data, error } = await supabase
    .from('transactions')
    .update({
      description: params.description,
      amount: params.amount,
      type: params.type as TxType | undefined,
      category: params.category,
      transaction_date: params.transaction_date,
      paid_by: params.paid_by,
      receipt_url: params.receipt_url,
    })
    .eq('id', transactionId)
    .select()
    .single()

  if (error) throw error
  return data
}

// ============ Receipt Upload ============

/**
 * Xóa file ảnh minh chứng từ Supabase Storage.
 * Trích xuất path từ public URL.
 */
export async function deleteReceiptFile(receiptUrl: string): Promise<void> {
  try {
    // Extract file path from public URL
    // URL format: https://<project>.supabase.co/storage/v1/object/public/receipts/<path>
    const match = receiptUrl.match(/\/receipts\/(.+)$/)
    if (!match) return

    const filePath = match[1]
    await supabase.storage.from('receipts').remove([filePath])
  } catch {
    // Silently fail — file might already be deleted
  }
}

/**
 * Upload ảnh minh chứng cho giao dịch chi.
 * Lưu vào Supabase Storage bucket "receipts".
 * Returns public URL of the uploaded image.
 */
export async function uploadReceipt(file: File): Promise<string> {
  const ext = file.name.split('.').pop() ?? 'jpg'
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const filePath = `transactions/${fileName}`

  const { error: uploadError } = await supabase.storage
    .from('receipts')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
    })

  if (uploadError) throw uploadError

  const { data } = supabase.storage
    .from('receipts')
    .getPublicUrl(filePath)

  return data.publicUrl
}
