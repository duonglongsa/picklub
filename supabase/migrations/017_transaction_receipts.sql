-- ============================================================
-- Transaction Receipt Images
-- Adds receipt_url column for expense proof/evidence images
-- ============================================================

-- Add receipt_url column to transactions
ALTER TABLE public.transactions
  ADD COLUMN receipt_url TEXT DEFAULT NULL;

-- Create storage bucket for receipts
INSERT INTO storage.buckets (id, name, public)
VALUES ('receipts', 'receipts', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies: authenticated users can upload
CREATE POLICY "Authenticated users can upload receipts"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'receipts');

-- Storage policies: anyone can view (public bucket)
CREATE POLICY "Anyone can view receipts"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'receipts');

-- Storage policies: admins can delete receipts
CREATE POLICY "Admins can delete receipts"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'receipts'
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'ADMIN'
    )
  );
