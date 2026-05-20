import type { PostgrestError } from '@supabase/supabase-js'
import type { AuthError } from '@supabase/supabase-js'

/**
 * Map club-related errors to Vietnamese user-facing messages.
 * Accepts PostgrestError (from Supabase queries) or regular Error (from thrown errors in services).
 */
export function handleClubError(error: PostgrestError | Error): string {
  const msg = error.message ?? ''
  const code = 'code' in error ? (error as PostgrestError).code : ''

  // Membership duplicate (unique constraint violation)
  if (code === '23505' && msg.includes('memberships_club_id_user_id_key')) {
    return 'Bạn đã là thành viên hoặc đang chờ duyệt'
  }

  // Club name validation (check constraint violation)
  if (code === '23514' && msg.includes('club_name_length')) {
    return 'Tên câu lạc bộ phải từ 1-100 ký tự'
  }

  // Custom function errors (RAISE EXCEPTION messages)
  if (msg.includes('Not a member of this club')) {
    return 'Bạn không phải thành viên của câu lạc bộ này'
  }
  if (msg.includes('not active members of this club')) {
    return 'Một hoặc nhiều người chơi không phải thành viên CLB'
  }
  if (msg.includes('Only club admins')) {
    return 'Bạn không có quyền thực hiện thao tác này'
  }
  if (msg.includes('at least one admin')) {
    return 'Câu lạc bộ phải có ít nhất một quản trị viên'
  }
  if (msg.includes('user not found')) {
    return 'Không tìm thấy người dùng với email này'
  }

  return 'Đã xảy ra lỗi. Vui lòng thử lại.'
}

/**
 * Map Supabase errors to Vietnamese user-facing messages.
 */
export function handleSupabaseError(error: PostgrestError | AuthError): string {
  // Auth errors
  if ('message' in error && error.message.includes('already registered')) {
    return 'Email đã được sử dụng'
  }
  if ('message' in error && error.message.includes('Invalid login credentials')) {
    return 'Email hoặc mật khẩu không đúng'
  }

  // RLS / permission errors
  if ('code' in error && error.code === '42501') {
    return 'Bạn không có quyền thực hiện thao tác này'
  }

  // Custom function errors (RAISE EXCEPTION)
  if ('message' in error) {
    const msg = error.message
    if (msg.includes('Singles match requires')) return 'Trận đơn cần đúng 1 người mỗi đội'
    if (msg.includes('Doubles match requires')) return 'Trận đôi cần đúng 2 người mỗi đội'
    if (msg.includes('All player IDs must be distinct')) return 'Người chơi không được trùng nhau'
    if (msg.includes('not found')) return 'Không tìm thấy người chơi'
  }

  // Check constraint violations
  if ('code' in error && error.code === '23514') {
    return 'Dữ liệu không hợp lệ'
  }

  return 'Đã xảy ra lỗi. Vui lòng thử lại.'
}
