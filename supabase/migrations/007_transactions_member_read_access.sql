-- ============================================================
-- Migration: Cho phép member xem transactions (read-only)
-- Trước đó: chỉ ADMIN mới SELECT được transactions
-- Sau: tất cả authenticated user đều SELECT được
-- INSERT/UPDATE/DELETE vẫn chỉ dành cho ADMIN
-- ============================================================

-- Xóa policy SELECT cũ (chỉ admin)
DROP POLICY IF EXISTS "Only admins can view transactions" ON public.transactions;

-- Tạo policy SELECT mới: tất cả authenticated user đều xem được
CREATE POLICY "Authenticated users can view transactions"
    ON public.transactions FOR SELECT
    TO authenticated
    USING (true);

-- Cập nhật comment cho function get_financial_summary
COMMENT ON FUNCTION public.get_financial_summary IS
    'Tính tổng hợp tài chính. Tất cả authenticated user đều gọi được (SECURITY INVOKER + RLS SELECT cho mọi member).';
