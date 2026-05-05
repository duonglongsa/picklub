-- ============================================================
-- Add paid_by column to transactions table
-- Tracks the member who made the payment (for INCOME transactions)
-- ============================================================

-- Add nullable paid_by column referencing profiles
ALTER TABLE public.transactions
  ADD COLUMN paid_by UUID REFERENCES public.profiles(id);

-- Create index for lookups by paid_by
CREATE INDEX idx_transactions_paid_by ON public.transactions(paid_by);

-- Populate paid_by for existing INCOME transactions using known user IDs
-- Mapping:
--   Dương Long (E Long, Lê Dương Long)  = e370d0c4-8d65-406b-94e7-e0d8cdd3822b
--   Đoàn Việt Sơn (A Sơn)               = c451eddd-618a-41b2-b1a0-ffb9e47da943
--   Trần Minh Phúc (A Phúc)             = 88bd6a05-7208-434c-8731-f274120f7dd3
--   Nguyễn Bắc Việt (A Việt)            = 1bd36041-8579-45aa-8e0c-cb0fd60b96b0
--   Đỗ Mạnh Hà (A Hà)                   = 94c3d476-9453-4046-9885-5b230de1f401
--   Nguyễn Huy Vương                     = d51186fb-75a9-4a42-b874-ec949f9198b5
--   Vũ Xuân Năm (A Năm)                 = 9210985a-24a5-45e8-b9af-6a8443b6961e
--   Vũ Văn Sự                            = c356de3a-4221-4956-9df9-99aca1cf49cb
--   Đỗ Xuân Linh                         = 41f54415-6437-4a94-a0b6-febd0f14879b

-- Mạnh thường quân
UPDATE public.transactions SET paid_by = 'c451eddd-618a-41b2-b1a0-ffb9e47da943'
  WHERE description = 'A Sơn - Ủng hộ CLB (nguồn poker)';

UPDATE public.transactions SET paid_by = 'c451eddd-618a-41b2-b1a0-ffb9e47da943'
  WHERE description = 'A Sơn - Thua kèo nước';

UPDATE public.transactions SET paid_by = '9210985a-24a5-45e8-b9af-6a8443b6961e'
  WHERE description = 'A Năm - Ủng hộ team building';

UPDATE public.transactions SET paid_by = 'e370d0c4-8d65-406b-94e7-e0d8cdd3822b'
  WHERE description = 'E Long - Đóng phạt điểm danh không đi';

UPDATE public.transactions SET paid_by = '88bd6a05-7208-434c-8731-f274120f7dd3'
  WHERE description = 'A Phúc (Top 1 CLB) - Ủng hộ quỹ';

UPDATE public.transactions SET paid_by = '1bd36041-8579-45aa-8e0c-cb0fd60b96b0'
  WHERE description = 'A Việt - Đóng phạt điểm danh 50/50 không đi';

UPDATE public.transactions SET paid_by = '88bd6a05-7208-434c-8731-f274120f7dd3'
  WHERE description = 'A Phúc - Đóng phạt không đi';

UPDATE public.transactions SET paid_by = '94c3d476-9453-4046-9885-5b230de1f401'
  WHERE description = 'A Hà - Đóng phạt không đi';

UPDATE public.transactions SET paid_by = '1bd36041-8579-45aa-8e0c-cb0fd60b96b0'
  WHERE description = 'A Việt - Thua kèo nước';

UPDATE public.transactions SET paid_by = '88bd6a05-7208-434c-8731-f274120f7dd3'
  WHERE description LIKE 'A Phúc + A Sơn - Thua kèo nước';

-- Hội phí
UPDATE public.transactions SET paid_by = 'c451eddd-618a-41b2-b1a0-ffb9e47da943'
  WHERE description LIKE 'Đoàn Việt Sơn - Hội phí%';

UPDATE public.transactions SET paid_by = '94c3d476-9453-4046-9885-5b230de1f401'
  WHERE description = 'Đỗ Mạnh Hà - Hội phí tháng 4/2026';

UPDATE public.transactions SET paid_by = '88bd6a05-7208-434c-8731-f274120f7dd3'
  WHERE description = 'Trần Minh Phúc - Hội phí tháng 4/2026';

UPDATE public.transactions SET paid_by = 'd51186fb-75a9-4a42-b874-ec949f9198b5'
  WHERE description = 'Nguyễn Huy Vương - Hội phí tháng 4/2026';

UPDATE public.transactions SET paid_by = '1bd36041-8579-45aa-8e0c-cb0fd60b96b0'
  WHERE description = 'Nguyễn Bắc Việt - Hội phí tháng 4/2026';

UPDATE public.transactions SET paid_by = 'e370d0c4-8d65-406b-94e7-e0d8cdd3822b'
  WHERE description = 'Lê Dương Long - Hội phí tháng 4/2026';

UPDATE public.transactions SET paid_by = '9210985a-24a5-45e8-b9af-6a8443b6961e'
  WHERE description = 'Vũ Xuân Năm - Hội phí tháng 4/2026';

UPDATE public.transactions SET paid_by = 'c356de3a-4221-4956-9df9-99aca1cf49cb'
  WHERE description = 'Vũ Văn Sự - Hội phí tháng 4/2026';

UPDATE public.transactions SET paid_by = '41f54415-6437-4a94-a0b6-febd0f14879b'
  WHERE description = 'Đỗ Xuân Linh - Hội phí tháng 4/2026';

UPDATE public.transactions SET paid_by = 'c451eddd-618a-41b2-b1a0-ffb9e47da943'
  WHERE description = 'A Sơn đóng phí tháng 5, 6';

-- Comment
COMMENT ON COLUMN public.transactions.paid_by IS 'UUID of the member who made this payment (for INCOME transactions)';
