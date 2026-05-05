-- ============================================================
-- Migration 008: Match approval workflow, court as text,
--                per-set scores, and created_by tracking
-- ============================================================

-- Match status enum
CREATE TYPE public.match_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- Add new columns to matches
ALTER TABLE public.matches
    ADD COLUMN status public.match_status NOT NULL DEFAULT 'PENDING',
    ADD COLUMN court TEXT,
    ADD COLUMN created_by UUID REFERENCES public.profiles(id),
    ADD COLUMN approved_by UUID REFERENCES public.profiles(id),
    ADD COLUMN approved_at TIMESTAMPTZ;

-- Backfill existing matches as APPROVED (they were already recorded)
UPDATE public.matches SET status = 'APPROVED';

-- Match sets table — stores per-set scores
CREATE TABLE public.match_sets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
    set_number SMALLINT NOT NULL,
    team_a_score SMALLINT NOT NULL,
    team_b_score SMALLINT NOT NULL,
    UNIQUE(match_id, set_number),
    CONSTRAINT set_number_range CHECK (set_number BETWEEN 1 AND 5),
    CONSTRAINT scores_non_negative CHECK (team_a_score >= 0 AND team_b_score >= 0)
);

CREATE INDEX idx_match_sets_match_id ON public.match_sets(match_id);

-- RLS for match_sets
ALTER TABLE public.match_sets ENABLE ROW LEVEL SECURITY;

-- All authenticated users can read match_sets
CREATE POLICY "match_sets_select" ON public.match_sets
    FOR SELECT TO authenticated USING (true);

-- Only the record_match function (SECURITY DEFINER) inserts match_sets,
-- so no direct INSERT policy needed for regular users.

-- Admin can approve/reject matches
CREATE POLICY "matches_admin_update" ON public.matches
    FOR UPDATE TO authenticated
    USING (
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'ADMIN')
    )
    WITH CHECK (
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'ADMIN')
    );
