import type { PostgrestError } from '@supabase/supabase-js'
import type { AuthError } from '@supabase/supabase-js'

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
