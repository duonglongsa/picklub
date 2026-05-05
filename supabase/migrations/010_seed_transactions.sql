-- ============================================================
-- Seed: Thu chi CLB KTUD Pickleball
-- ============================================================
-- Thay ':admin_uid' bằng UUID thực của admin user trong bảng profiles.
-- Ví dụ: SET admin_uid = 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx';
--
-- Cách chạy:
--   psql -v admin_uid="'<your-admin-uuid>'" -f 010_seed_transactions.sql
--   Hoặc thay trực tiếp tất cả :admin_uid trong file bằng UUID thật.
-- ============================================================

DO $$
DECLARE
  v_admin_uid UUID;
BEGIN
  -- Lấy admin user đầu tiên. Nếu muốn chỉ định cụ thể, thay dòng dưới:
  -- v_admin_uid := 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx'::UUID;
  SELECT id INTO v_admin_uid
    FROM public.profiles
   WHERE role = 'ADMIN'
   LIMIT 1;

  IF v_admin_uid IS NULL THEN
    RAISE EXCEPTION 'Không tìm thấy admin user trong bảng profiles. Hãy tạo admin trước.';
  END IF;

  -- ==========================================================
  -- 1. MẠN THƯỜNG QUÂN (INCOME - category: 'Mạnh thường quân')
  -- ==========================================================
  INSERT INTO public.transactions (description, amount, type, category, transaction_date, created_by) VALUES
    ('A Sơn - Ủng hộ CLB (nguồn poker)',                   3000000, 'INCOME', 'Mạnh thường quân', '2026-01-23', v_admin_uid),
    ('A Phúc + A Sơn - Thua kèo nước',                       60000, 'INCOME', 'Mạnh thường quân', '2026-03-31', v_admin_uid),
    ('A Năm - Ủng hộ team building',                         825000, 'INCOME', 'Mạnh thường quân', '2026-04-13', v_admin_uid),
    ('E Long - Đóng phạt điểm danh không đi',                 50000, 'INCOME', 'Mạnh thường quân', '2026-04-15', v_admin_uid),
    ('A Phúc (Top 1 CLB) - Ủng hộ quỹ',                    1000000, 'INCOME', 'Mạnh thường quân', '2026-04-15', v_admin_uid),
    ('A Việt - Đóng phạt điểm danh 50/50 không đi',           25000, 'INCOME', 'Mạnh thường quân', '2026-04-15', v_admin_uid),
    ('A Phúc - Đóng phạt không đi',                            50000, 'INCOME', 'Mạnh thường quân', '2026-04-21', v_admin_uid),
    ('A Hà - Đóng phạt không đi',                              50000, 'INCOME', 'Mạnh thường quân', '2026-04-21', v_admin_uid),
    ('A Sơn - Thua kèo nước',                                151000, 'INCOME', 'Mạnh thường quân', '2026-04-22', v_admin_uid),
    ('A Việt - Thua kèo nước',                                 30000, 'INCOME', 'Mạnh thường quân', '2026-04-22', v_admin_uid),
    ('A Phúc - Đóng phạt không đi',                            50000, 'INCOME', 'Mạnh thường quân', '2026-04-28', v_admin_uid);

  -- ==========================================================
  -- 2. HỘI PHÍ THÀNH VIÊN (INCOME - category: 'Hội phí')
  -- ==========================================================
  INSERT INTO public.transactions (description, amount, type, category, transaction_date, created_by) VALUES
    -- Đỗ Mạnh Hà
    ('Đỗ Mạnh Hà - Hội phí tháng 4/2026',                   400000, 'INCOME', 'Hội phí', '2026-04-01', v_admin_uid),
    -- Đoàn Việt Sơn (3 tháng)
    ('Đoàn Việt Sơn - Hội phí tháng 4/2026',                 800000, 'INCOME', 'Hội phí', '2026-04-01', v_admin_uid),
    ('Đoàn Việt Sơn - Hội phí tháng 5/2026',                 800000, 'INCOME', 'Hội phí', '2026-05-01', v_admin_uid),
    ('Đoàn Việt Sơn - Hội phí tháng 6/2026',                 800000, 'INCOME', 'Hội phí', '2026-06-01', v_admin_uid),
    -- Nguyễn Huy Vương
    ('Nguyễn Huy Vương - Hội phí tháng 4/2026',              400000, 'INCOME', 'Hội phí', '2026-04-01', v_admin_uid),
    -- Nguyễn Bắc Việt
    ('Nguyễn Bắc Việt - Hội phí tháng 4/2026',               400000, 'INCOME', 'Hội phí', '2026-04-01', v_admin_uid),
    -- Lê Dương Long
    ('Lê Dương Long - Hội phí tháng 4/2026',                  400000, 'INCOME', 'Hội phí', '2026-04-01', v_admin_uid),
    -- Trần Minh Phúc
    ('Trần Minh Phúc - Hội phí tháng 4/2026',                 400000, 'INCOME', 'Hội phí', '2026-04-01', v_admin_uid),
    -- Vũ Xuân Năm
    ('Vũ Xuân Năm - Hội phí tháng 4/2026',                    400000, 'INCOME', 'Hội phí', '2026-04-01', v_admin_uid),
    -- Vũ Văn Sự
    ('Vũ Văn Sự - Hội phí tháng 4/2026',                      400000, 'INCOME', 'Hội phí', '2026-04-01', v_admin_uid),
    -- Đỗ Xuân Linh
    ('Đỗ Xuân Linh - Hội phí tháng 4/2026',                   400000, 'INCOME', 'Hội phí', '2026-04-01', v_admin_uid);

  -- ==========================================================
  -- 3. CHI TIÊU (EXPENSE - category: theo hạng mục)
  -- ==========================================================
  INSERT INTO public.transactions (description, amount, type, category, transaction_date, created_by) VALUES
    ('Tiền sân nước - 62 Nguyễn Huy Tưởng',                   470000, 'EXPENSE', 'Sân bãi',    '2026-03-03', v_admin_uid),
    ('3 hộp bóng 48 lỗ + 6 bóng 40 lỗ',                      573000, 'EXPENSE', 'Dụng cụ',    '2026-03-03', v_admin_uid),
    ('Đặt sân - 62 Nguyễn Huy Tưởng',                         400000, 'EXPENSE', 'Sân bãi',    '2026-03-10', v_admin_uid),
    ('Tiền nước',                                                65000, 'EXPENSE', 'Nước uống',  '2026-03-10', v_admin_uid),
    ('Đặt 2 sân - 62 Nguyễn Huy Tưởng',                       800000, 'EXPENSE', 'Sân bãi',    '2026-03-17', v_admin_uid),
    ('Tiền thuê vợt + Tiền nước',                              150000, 'EXPENSE', 'Dụng cụ',    '2026-03-17', v_admin_uid),
    ('Đặt sân Nguyễn Xiển',                                    440000, 'EXPENSE', 'Sân bãi',    '2026-03-24', v_admin_uid),
    ('Tiền nước',                                                85000, 'EXPENSE', 'Nước uống',  '2026-03-24', v_admin_uid),
    ('Đặt sân trong nhà Nhân Chính',                           400000, 'EXPENSE', 'Sân bãi',    '2026-03-31', v_admin_uid),
    ('Tiền nước',                                                95000, 'EXPENSE', 'Nước uống',  '2026-03-31', v_admin_uid),
    ('Sân 282 Nguyễn Huy Tưởng + nước + thuê vợt',            625000, 'EXPENSE', 'Sân bãi',    '2026-04-07', v_admin_uid),
    ('Cọc sân cố định 282 NHT 3 trận tháng 4',              2025000, 'EXPENSE', 'Sân bãi',    '2026-04-07', v_admin_uid),
    ('Tiền nước',                                                90000, 'EXPENSE', 'Nước uống',  '2026-04-15', v_admin_uid),
    ('Tiền nước',                                               179000, 'EXPENSE', 'Nước uống',  '2026-04-21', v_admin_uid),
    ('Đóng tiền sân tháng 5',                                 2700000, 'EXPENSE', 'Sân bãi',    '2026-04-25', v_admin_uid),
    ('Tiền nước',                                               125000, 'EXPENSE', 'Nước uống',  '2026-04-28', v_admin_uid);

END $$;
