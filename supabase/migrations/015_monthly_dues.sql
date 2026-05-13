-- ============================================================
-- Monthly Dues Tracking
-- Tracks whether each member has paid their monthly club fee
-- ============================================================

-- Status: 'paid' = đã đóng (✓), 'unpaid' = chưa đóng (✗), 'exempt' = không tham gia (-)
CREATE TABLE public.monthly_dues (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    month DATE NOT NULL, -- first day of the month, e.g. '2025-01-01'
    status TEXT NOT NULL DEFAULT 'unpaid' CHECK (status IN ('paid', 'unpaid', 'exempt')),
    updated_by UUID REFERENCES public.profiles(id),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(user_id, month)
);

CREATE INDEX idx_monthly_dues_month ON public.monthly_dues(month DESC);
CREATE INDEX idx_monthly_dues_user ON public.monthly_dues(user_id);

-- RLS policies
ALTER TABLE public.monthly_dues ENABLE ROW LEVEL SECURITY;

-- All authenticated users can read monthly dues
CREATE POLICY "Members can view monthly dues"
    ON public.monthly_dues FOR SELECT
    TO authenticated
    USING (true);

-- Only admins can insert/update/delete
CREATE POLICY "Admins can manage monthly dues"
    ON public.monthly_dues FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role = 'ADMIN'
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role = 'ADMIN'
        )
    );
