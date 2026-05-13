-- ============================================================
-- Link monthly_dues to transactions
-- Allows tracking which transaction corresponds to a dues payment
-- ============================================================

ALTER TABLE public.monthly_dues
  ADD COLUMN transaction_id UUID REFERENCES public.transactions(id) ON DELETE SET NULL;

CREATE INDEX idx_monthly_dues_transaction ON public.monthly_dues(transaction_id);

-- Add delete policy for transactions (admin only)
-- This allows admins to delete transactions linked to dues when unmarking payment
CREATE POLICY "Admins can delete transactions"
    ON public.transactions FOR DELETE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = auth.uid() AND role = 'ADMIN'
        )
    );
