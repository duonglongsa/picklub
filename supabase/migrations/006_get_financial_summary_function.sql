-- ============================================================
-- Financial Summary Database Function
-- Tính tổng hợp tài chính: total_income, total_expense, balance, transaction_count
-- Hỗ trợ filter theo date range (optional)
-- Requirements: 9.3, 9.4, 9.5, 9.6, 9.7
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_financial_summary(
    p_from_date DATE DEFAULT NULL,
    p_to_date DATE DEFAULT NULL
)
RETURNS JSON
AS $$
DECLARE
    v_income BIGINT;
    v_expense BIGINT;
    v_count INTEGER;
BEGIN
    -- RLS enforces access control on transactions table (SELECT: all authenticated, write: admin-only)
    SELECT
        COALESCE(SUM(CASE WHEN type = 'INCOME' THEN amount ELSE 0 END), 0),
        COALESCE(SUM(CASE WHEN type = 'EXPENSE' THEN amount ELSE 0 END), 0),
        COUNT(*)
    INTO v_income, v_expense, v_count
    FROM public.transactions
    WHERE (p_from_date IS NULL OR transaction_date >= p_from_date)
      AND (p_to_date IS NULL OR transaction_date <= p_to_date);

    RETURN json_build_object(
        'total_income', v_income,
        'total_expense', v_expense,
        'balance', v_income - v_expense,
        'transaction_count', v_count
    );
END;
$$ LANGUAGE plpgsql STABLE SECURITY INVOKER;
