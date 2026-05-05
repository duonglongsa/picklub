import { describe, it, expect } from 'vitest'
import { handleSupabaseError } from '../../lib/error-handler'

describe('handleSupabaseError', () => {
  it('returns Vietnamese message for duplicate email', () => {
    const error = { message: 'User already registered', status: 422 }
    expect(handleSupabaseError(error as any)).toBe('Email đã được sử dụng')
  })

  it('returns Vietnamese message for invalid credentials', () => {
    const error = { message: 'Invalid login credentials', status: 400 }
    expect(handleSupabaseError(error as any)).toBe('Email hoặc mật khẩu không đúng')
  })

  it('returns Vietnamese message for RLS permission error', () => {
    const error = { message: 'permission denied', code: '42501', details: '', hint: '' }
    expect(handleSupabaseError(error as any)).toBe('Bạn không có quyền thực hiện thao tác này')
  })

  it('returns Vietnamese message for singles match validation', () => {
    const error = { message: 'Singles match requires exactly 1 player per team', code: 'P0001', details: '', hint: '' }
    expect(handleSupabaseError(error as any)).toBe('Trận đơn cần đúng 1 người mỗi đội')
  })

  it('returns Vietnamese message for doubles match validation', () => {
    const error = { message: 'Doubles match requires exactly 2 players per team', code: 'P0001', details: '', hint: '' }
    expect(handleSupabaseError(error as any)).toBe('Trận đôi cần đúng 2 người mỗi đội')
  })

  it('returns Vietnamese message for duplicate players', () => {
    const error = { message: 'All player IDs must be distinct', code: 'P0001', details: '', hint: '' }
    expect(handleSupabaseError(error as any)).toBe('Người chơi không được trùng nhau')
  })

  it('returns Vietnamese message for player not found', () => {
    const error = { message: 'One or more players not found', code: 'P0001', details: '', hint: '' }
    expect(handleSupabaseError(error as any)).toBe('Không tìm thấy người chơi')
  })

  it('returns Vietnamese message for check constraint violation', () => {
    const error = { message: 'new row violates check constraint', code: '23514', details: '', hint: '' }
    expect(handleSupabaseError(error as any)).toBe('Dữ liệu không hợp lệ')
  })

  it('returns generic Vietnamese error for unknown errors', () => {
    const error = { message: 'something unexpected', code: '99999', details: '', hint: '' }
    expect(handleSupabaseError(error as any)).toBe('Đã xảy ra lỗi. Vui lòng thử lại.')
  })
})
