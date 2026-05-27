-- Add youtube_url column to matches table
ALTER TABLE public.matches
    ADD COLUMN youtube_url TEXT;

-- No NOT NULL constraint — URL is optional
-- No index needed — we never query by youtube_url
-- No additional RLS policy needed — existing "Club admins can update matches" policy covers the new column
