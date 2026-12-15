BEGIN;

-- Repair only unambiguous links with independent corroboration from the ledger.
WITH candidates AS (
  SELECT d.id AS due_id, candidate.id AS transaction_id
  FROM public.monthly_dues d
  JOIN public.transactions old ON old.id = d.transaction_id AND old.club_id <> d.club_id
  JOIN public.transactions candidate ON candidate.club_id = d.club_id
    AND candidate.paid_by = d.user_id AND candidate.type = 'INCOME'
    AND candidate.category = 'Hội phí' AND candidate.amount = old.amount
    AND substring(lower(candidate.description) FROM 'tháng[[:space:]]+([0-9]{1,2}/[0-9]{4})')
      IN (to_char(d.month, 'FMMM/YYYY'), to_char(d.month, 'MM/YYYY'))
  WHERE NOT EXISTS (
    SELECT 1 FROM public.monthly_dues used WHERE used.transaction_id = candidate.id
  )
), unique_candidates AS (
  SELECT *, count(*) OVER (PARTITION BY due_id) AS per_due,
    count(*) OVER (PARTITION BY transaction_id) AS per_transaction
  FROM candidates
)
UPDATE public.monthly_dues d SET transaction_id = candidate.transaction_id
FROM unique_candidates candidate
WHERE d.id = candidate.due_id AND candidate.per_due = 1 AND candidate.per_transaction = 1;

ALTER TABLE public.transactions ADD CONSTRAINT transactions_dues_reference_key
  UNIQUE (club_id, id, paid_by, type, category);

ALTER TABLE public.monthly_dues
  DROP CONSTRAINT monthly_dues_user_id_month_key,
  DROP CONSTRAINT monthly_dues_transaction_id_fkey,
  ADD CONSTRAINT monthly_dues_club_user_month_key UNIQUE (club_id, user_id, month),
  ADD CONSTRAINT monthly_dues_single_transaction_key UNIQUE (transaction_id),
  ADD CONSTRAINT monthly_dues_month_start CHECK (extract(day FROM month) = 1),
  ADD CONSTRAINT monthly_dues_link_requires_paid CHECK (transaction_id IS NULL OR status = 'paid'),
  ADD COLUMN transaction_type public.tx_type GENERATED ALWAYS AS ('INCOME'::public.tx_type) STORED,
  ADD COLUMN transaction_category text GENERATED ALWAYS AS ('Hội phí'::text) STORED;

ALTER TABLE public.monthly_dues ADD CONSTRAINT monthly_dues_transaction_scope_fkey
  FOREIGN KEY (club_id, transaction_id, user_id, transaction_type, transaction_category)
  REFERENCES public.transactions (club_id, id, paid_by, type, category) DEFERRABLE INITIALLY DEFERRED;

CREATE FUNCTION public.save_monthly_due(
  p_club_id uuid, p_user_id uuid, p_month date, p_status text,
  p_expected_status text, p_expected_transaction_id uuid DEFAULT NULL,
  p_transaction_id uuid DEFAULT NULL, p_amount numeric DEFAULT NULL,
  p_transaction_date date DEFAULT NULL, p_delete_transaction boolean DEFAULT false
) RETURNS public.monthly_dues
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  current_due public.monthly_dues;
  saved_due public.monthly_dues;
  linked_id uuid := p_transaction_id;
  member_name text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.memberships
    WHERE club_id = p_club_id AND user_id = auth.uid()
      AND role = 'ADMIN' AND status = 'ACTIVE'
  ) THEN
    RAISE EXCEPTION 'Chỉ quản trị viên CLB mới được cập nhật quỹ.' USING ERRCODE = '42501';
  END IF;
  IF p_status IS NULL OR p_status NOT IN ('paid', 'unpaid', 'exempt')
     OR p_month IS NULL OR extract(day FROM p_month) <> 1 THEN
    RAISE EXCEPTION 'Tháng hoặc trạng thái không hợp lệ.';
  END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_club_id::text || '/' || p_user_id::text || '/' || p_month::text, 0)
  );
  SELECT * INTO current_due FROM public.monthly_dues
    WHERE club_id = p_club_id AND user_id = p_user_id AND month = p_month FOR UPDATE;

  IF coalesce(current_due.status, 'unpaid') IS DISTINCT FROM p_expected_status
     OR current_due.transaction_id IS DISTINCT FROM p_expected_transaction_id THEN
    RAISE EXCEPTION 'Trạng thái quỹ đã thay đổi. Vui lòng tải lại trước khi thử lại.';
  END IF;

  IF p_status = 'paid' THEN
    SELECT p.full_name INTO member_name FROM public.profiles p
    JOIN public.memberships m ON m.user_id = p.id
    WHERE m.club_id = p_club_id AND m.user_id = p_user_id AND m.status = 'ACTIVE';
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Thành viên không hoạt động trong CLB.';
    END IF;
    IF current_due.transaction_id IS NOT NULL OR p_delete_transaction THEN
      RAISE EXCEPTION 'Khoản quỹ đã có giao dịch liên kết.';
    END IF;
    IF linked_id IS NULL THEN
      IF p_amount IS NULL OR p_amount <= 0 OR p_amount <> trunc(p_amount)
         OR p_amount::text IN ('NaN', 'Infinity', '-Infinity') OR p_transaction_date IS NULL THEN
        RAISE EXCEPTION 'Số tiền hoặc ngày thu không hợp lệ.';
      END IF;
      INSERT INTO public.transactions (
        club_id, created_by, paid_by, amount, type, category, description, transaction_date
      ) VALUES (
        p_club_id, auth.uid(), p_user_id, p_amount, 'INCOME', 'Hội phí',
        member_name || ' đóng quỹ tháng ' || to_char(p_month, 'FMMM/YYYY'), p_transaction_date
      ) RETURNING id INTO linked_id;
    ELSIF p_amount IS NOT NULL OR p_transaction_date IS NOT NULL THEN
      RAISE EXCEPTION 'Chọn giao dịch có sẵn hoặc tạo khoản thu mới.';
    END IF;
  ELSIF linked_id IS NOT NULL OR p_amount IS NOT NULL OR p_transaction_date IS NOT NULL THEN
    RAISE EXCEPTION 'Chỉ khoản đã đóng mới được liên kết giao dịch.';
  ELSIF p_delete_transaction AND current_due.transaction_id IS NULL THEN
    RAISE EXCEPTION 'Không có giao dịch liên kết để xóa.';
  END IF;

  INSERT INTO public.monthly_dues (club_id, user_id, month, status, transaction_id, updated_by, updated_at)
    VALUES (p_club_id, p_user_id, p_month, p_status, linked_id, auth.uid(), now())
    ON CONFLICT (club_id, user_id, month) DO UPDATE
    SET status = excluded.status, transaction_id = excluded.transaction_id,
        updated_by = excluded.updated_by, updated_at = excluded.updated_at
    RETURNING * INTO saved_due;
  IF p_delete_transaction THEN
    DELETE FROM public.transactions
      WHERE id = current_due.transaction_id AND club_id = p_club_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Không thể xóa giao dịch liên kết.';
    END IF;
  END IF;
  RETURN saved_due;
END;
$$;
REVOKE ALL ON FUNCTION public.save_monthly_due(uuid, uuid, date, text, text, uuid, uuid, numeric, date, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_monthly_due(uuid, uuid, date, text, text, uuid, uuid, numeric, date, boolean) TO authenticated;

COMMIT;
