import { supabase } from '../lib/supabase'
import type { Transaction, TxType } from '../lib/database.types'

// ============ Types ============

export interface CreateTransactionParams {
  description: string
  amount: number
  type: 'INCOME' | 'EXPENSE'
  category: string
  transaction_date: string
  paid_by?: string | null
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
  params: CreateTransactionParams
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
  filters?: TransactionFilters
): Promise<Transaction[]> {
  let query = supabase
    .from('transactions')
    .select('*')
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
  fromDate?: string,
  toDate?: string
): Promise<FinancialSummary> {
  const { data, error } = await supabase.rpc('get_financial_summary', {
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
