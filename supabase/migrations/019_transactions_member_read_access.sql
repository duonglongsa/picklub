-- ============================================================
-- Migration 019: Cho phép tất cả member trong club xem transactions (read-only)
-- Trước đó (018): chỉ club admin mới SELECT được transactions
-- Sau: tất cả active member trong club đều SELECT được
-- INSERT/UPDATE/DELETE vẫn chỉ dành cho club admin
-- ============================================================

-- Xóa policy SELECT cũ (chỉ admin)
DROP POLICY IF EXISTS "Club admins can view club transactions" ON public.transactions;

-- Tạo policy SELECT mới: tất cả active member trong club đều xem được
CREATE POLICY "Club members can view club transactions"
    ON public.transactions FOR SELECT
    TO authenticated
    USING (club_id IN (SELECT public.get_my_club_ids()));
