-- ============================================================
-- Migration 018: Multi-Club Management
-- ============================================================

-- STEP 1: Create new types and tables

CREATE TYPE public.membership_status AS ENUM ('ACTIVE', 'PENDING', 'INVITED');
CREATE TYPE public.membership_role AS ENUM ('MEMBER', 'ADMIN');

CREATE TABLE public.clubs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    created_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT club_name_length CHECK (char_length(name) > 0 AND char_length(name) <= 100)
);

CREATE TABLE public.memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role public.membership_role NOT NULL DEFAULT 'MEMBER',
    status public.membership_status NOT NULL DEFAULT 'PENDING',
    elo_rating INTEGER NOT NULL DEFAULT 1200,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(club_id, user_id),
    CONSTRAINT membership_elo_non_negative CHECK (elo_rating >= 0)
);

CREATE INDEX idx_memberships_club_id ON public.memberships(club_id);
CREATE INDEX idx_memberships_user_id ON public.memberships(user_id);
CREATE INDEX idx_memberships_club_status ON public.memberships(club_id, status);
CREATE INDEX idx_memberships_club_elo ON public.memberships(club_id, elo_rating DESC);

-- STEP 2: Create default club

INSERT INTO public.clubs (name, created_by)
SELECT 'KTUD Pickleball', COALESCE(
    (SELECT id FROM public.profiles WHERE role = 'ADMIN' ORDER BY created_at ASC LIMIT 1),
    (SELECT id FROM public.profiles ORDER BY created_at ASC LIMIT 1)
);

-- STEP 3: Create memberships for existing users

INSERT INTO public.memberships (club_id, user_id, role, status, elo_rating, joined_at)
SELECT
    (SELECT id FROM public.clubs WHERE name = 'KTUD Pickleball' LIMIT 1),
    p.id,
    p.role::TEXT::public.membership_role,
    'ACTIVE'::public.membership_status,
    p.elo_rating,
    p.created_at
FROM public.profiles p;

-- STEP 4-6: Add club_id, backfill, set NOT NULL

ALTER TABLE public.matches ADD COLUMN club_id UUID REFERENCES public.clubs(id);
ALTER TABLE public.transactions ADD COLUMN club_id UUID REFERENCES public.clubs(id);
ALTER TABLE public.monthly_dues ADD COLUMN club_id UUID REFERENCES public.clubs(id);

UPDATE public.matches SET club_id = (SELECT id FROM public.clubs WHERE name = 'KTUD Pickleball' LIMIT 1);
UPDATE public.transactions SET club_id = (SELECT id FROM public.clubs WHERE name = 'KTUD Pickleball' LIMIT 1);
UPDATE public.monthly_dues SET club_id = (SELECT id FROM public.clubs WHERE name = 'KTUD Pickleball' LIMIT 1);

ALTER TABLE public.matches ALTER COLUMN club_id SET NOT NULL;
ALTER TABLE public.transactions ALTER COLUMN club_id SET NOT NULL;
ALTER TABLE public.monthly_dues ALTER COLUMN club_id SET NOT NULL;

CREATE INDEX idx_matches_club_id ON public.matches(club_id);
CREATE INDEX idx_transactions_club_id ON public.transactions(club_id);
CREATE INDEX idx_monthly_dues_club_id ON public.monthly_dues(club_id);

-- STEP 7: Drop old RLS policies

DROP POLICY IF EXISTS "Authenticated users can view all matches" ON public.matches;
DROP POLICY IF EXISTS "No direct insert on matches" ON public.matches;
DROP POLICY IF EXISTS "matches_admin_update" ON public.matches;
DROP POLICY IF EXISTS "Authenticated users can view all match_players" ON public.match_players;
DROP POLICY IF EXISTS "No direct insert on match_players" ON public.match_players;
DROP POLICY IF EXISTS "Authenticated users can view transactions" ON public.transactions;
DROP POLICY IF EXISTS "Only admins can insert transactions" ON public.transactions;
DROP POLICY IF EXISTS "Only admins can update transactions" ON public.transactions;
DROP POLICY IF EXISTS "Only admins can delete transactions" ON public.transactions;
DROP POLICY IF EXISTS "Admins can delete transactions" ON public.transactions;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Members can view monthly dues" ON public.monthly_dues;
DROP POLICY IF EXISTS "Admins can manage monthly dues" ON public.monthly_dues;

-- STEP 8: New RLS policies

-- CLUBS
ALTER TABLE public.clubs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view clubs" ON public.clubs FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can create clubs" ON public.clubs FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());

-- MEMBERSHIPS (uses SECURITY DEFINER helpers to avoid infinite recursion)
ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.get_my_club_ids()
RETURNS SETOF UUID AS $$
  SELECT club_id FROM public.memberships WHERE user_id = auth.uid() AND status = 'ACTIVE';
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_club_admin(p_club_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.memberships
    WHERE club_id = p_club_id AND user_id = auth.uid() AND role = 'ADMIN' AND status = 'ACTIVE'
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

CREATE POLICY "Members can view club memberships" ON public.memberships FOR SELECT TO authenticated
  USING (club_id IN (SELECT public.get_my_club_ids()) OR user_id = auth.uid());

CREATE POLICY "Users can request to join or admins can invite" ON public.memberships FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR public.is_club_admin(club_id));

CREATE POLICY "Admins manage memberships, users manage own" ON public.memberships FOR UPDATE TO authenticated
  USING (public.is_club_admin(club_id) OR (user_id = auth.uid() AND status = 'INVITED'))
  WITH CHECK (public.is_club_admin(club_id) OR user_id = auth.uid());

CREATE POLICY "Admins or self can delete memberships" ON public.memberships FOR DELETE TO authenticated
  USING (public.is_club_admin(club_id) OR user_id = auth.uid());

-- Club admins can delete clubs
CREATE POLICY "Club admins can delete clubs" ON public.clubs FOR DELETE TO authenticated
  USING (public.is_club_admin(id));

-- MATCHES
CREATE POLICY "Club members can view club matches" ON public.matches FOR SELECT TO authenticated
  USING (club_id IN (SELECT public.get_my_club_ids()));

CREATE POLICY "No direct insert on matches" ON public.matches FOR INSERT TO authenticated WITH CHECK (false);

CREATE POLICY "Club admins can update matches" ON public.matches FOR UPDATE TO authenticated
  USING (public.is_club_admin(club_id)) WITH CHECK (public.is_club_admin(club_id));

-- MATCH_PLAYERS
CREATE POLICY "Club members can view match players" ON public.match_players FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.matches m WHERE m.id = match_players.match_id AND m.club_id IN (SELECT public.get_my_club_ids())
  ));

CREATE POLICY "No direct insert on match_players" ON public.match_players FOR INSERT TO authenticated WITH CHECK (false);

-- TRANSACTIONS
CREATE POLICY "Club admins can view club transactions" ON public.transactions FOR SELECT TO authenticated
  USING (public.is_club_admin(club_id));

CREATE POLICY "Club admins can insert club transactions" ON public.transactions FOR INSERT TO authenticated
  WITH CHECK (public.is_club_admin(club_id) AND created_by = auth.uid());

CREATE POLICY "Club admins can update club transactions" ON public.transactions FOR UPDATE TO authenticated
  USING (public.is_club_admin(club_id));

CREATE POLICY "Club admins can delete club transactions" ON public.transactions FOR DELETE TO authenticated
  USING (public.is_club_admin(club_id));

-- MONTHLY_DUES
CREATE POLICY "Club members can view monthly dues" ON public.monthly_dues FOR SELECT TO authenticated
  USING (club_id IN (SELECT public.get_my_club_ids()));

CREATE POLICY "Club admins can manage monthly dues" ON public.monthly_dues FOR INSERT TO authenticated
  WITH CHECK (public.is_club_admin(club_id));

CREATE POLICY "Club admins can update monthly dues" ON public.monthly_dues FOR UPDATE TO authenticated
  USING (public.is_club_admin(club_id));

CREATE POLICY "Club admins can delete monthly dues" ON public.monthly_dues FOR DELETE TO authenticated
  USING (public.is_club_admin(club_id));

-- PROFILES
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = id) WITH CHECK ((SELECT auth.uid()) = id);

-- ============================================================
-- STEP 9: Update database functions
-- ============================================================

CREATE OR REPLACE FUNCTION public.record_match(
    p_club_id UUID,
    p_mode public.match_mode,
    p_team_a_ids UUID[],
    p_team_b_ids UUID[],
    p_winner_team public.team_enum,
    p_played_at TIMESTAMPTZ DEFAULT now(),
    p_court TEXT DEFAULT NULL,
    p_sets JSON DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_match_id UUID;
    v_player_id UUID;
    v_elo INTEGER;
    v_set_record JSON;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.memberships
        WHERE club_id = p_club_id AND user_id = auth.uid() AND status = 'ACTIVE'
    ) THEN
        RAISE EXCEPTION 'Not a member of this club';
    END IF;

    IF p_mode = 'SINGLES' AND (array_length(p_team_a_ids, 1) != 1 OR array_length(p_team_b_ids, 1) != 1) THEN
        RAISE EXCEPTION 'Singles match requires exactly 1 player per team';
    END IF;
    IF p_mode = 'DOUBLES' AND (array_length(p_team_a_ids, 1) != 2 OR array_length(p_team_b_ids, 1) != 2) THEN
        RAISE EXCEPTION 'Doubles match requires exactly 2 players per team';
    END IF;

    IF (SELECT COUNT(DISTINCT id) FROM unnest(p_team_a_ids || p_team_b_ids) AS id) !=
       array_length(p_team_a_ids, 1) + array_length(p_team_b_ids, 1) THEN
        RAISE EXCEPTION 'All player IDs must be distinct';
    END IF;

    IF (SELECT COUNT(*) FROM public.memberships
        WHERE club_id = p_club_id AND user_id = ANY(p_team_a_ids || p_team_b_ids) AND status = 'ACTIVE')
       != array_length(p_team_a_ids, 1) + array_length(p_team_b_ids, 1) THEN
        RAISE EXCEPTION 'One or more players are not active members of this club';
    END IF;

    INSERT INTO public.matches (played_at, mode, status, court, created_by, club_id)
    VALUES (p_played_at, p_mode, 'PENDING', p_court, auth.uid(), p_club_id)
    RETURNING id INTO v_match_id;

    FOREACH v_player_id IN ARRAY p_team_a_ids LOOP
        SELECT elo_rating INTO v_elo FROM public.memberships
        WHERE club_id = p_club_id AND user_id = v_player_id AND status = 'ACTIVE';
        INSERT INTO public.match_players (match_id, user_id, team, is_winner, elo_before, elo_after, elo_change)
        VALUES (v_match_id, v_player_id, 'TEAM_A', (p_winner_team = 'TEAM_A'), v_elo, v_elo, 0);
    END LOOP;

    FOREACH v_player_id IN ARRAY p_team_b_ids LOOP
        SELECT elo_rating INTO v_elo FROM public.memberships
        WHERE club_id = p_club_id AND user_id = v_player_id AND status = 'ACTIVE';
        INSERT INTO public.match_players (match_id, user_id, team, is_winner, elo_before, elo_after, elo_change)
        VALUES (v_match_id, v_player_id, 'TEAM_B', (p_winner_team = 'TEAM_B'), v_elo, v_elo, 0);
    END LOOP;

    IF p_sets IS NOT NULL THEN
        FOR v_set_record IN SELECT * FROM json_array_elements(p_sets)
        LOOP
            INSERT INTO public.match_sets (match_id, set_number, team_a_score, team_b_score)
            VALUES (
                v_match_id,
                (v_set_record->>'set_number')::SMALLINT,
                (v_set_record->>'team_a_score')::SMALLINT,
                (v_set_record->>'team_b_score')::SMALLINT
            );
        END LOOP;
    END IF;

    RETURN json_build_object('match_id', v_match_id, 'status', 'PENDING', 'elo_changes', '[]'::JSON);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.approve_match(p_match_id UUID)
RETURNS JSON AS $$
DECLARE
    v_match RECORD;
    v_club_id UUID;
    v_team_a_avg INTEGER;
    v_team_b_avg INTEGER;
    v_elo_result RECORD;
    v_player RECORD;
    v_changes JSON[] := '{}';
    v_a_wins BOOLEAN;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    SELECT * INTO v_match FROM public.matches WHERE id = p_match_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Match not found'; END IF;
    IF v_match.status != 'PENDING' THEN RAISE EXCEPTION 'Match is not in PENDING status'; END IF;

    v_club_id := v_match.club_id;

    IF NOT EXISTS (
        SELECT 1 FROM public.memberships
        WHERE club_id = v_club_id AND user_id = auth.uid() AND role = 'ADMIN' AND status = 'ACTIVE'
    ) THEN
        RAISE EXCEPTION 'Only club admins can approve matches';
    END IF;

    v_a_wins := EXISTS (
        SELECT 1 FROM public.match_players WHERE match_id = p_match_id AND team = 'TEAM_A' AND is_winner = true
    );

    SELECT ROUND(AVG(m.elo_rating))::INTEGER INTO v_team_a_avg
    FROM public.match_players mp JOIN public.memberships m ON m.user_id = mp.user_id AND m.club_id = v_club_id
    WHERE mp.match_id = p_match_id AND mp.team = 'TEAM_A';

    SELECT ROUND(AVG(m.elo_rating))::INTEGER INTO v_team_b_avg
    FROM public.match_players mp JOIN public.memberships m ON m.user_id = mp.user_id AND m.club_id = v_club_id
    WHERE mp.match_id = p_match_id AND mp.team = 'TEAM_B';

    SELECT * INTO v_elo_result FROM public.calculate_elo(v_team_a_avg, v_team_b_avg, v_a_wins);

    FOR v_player IN
        SELECT mp.id AS mp_id, mp.user_id, mp.team, m.elo_rating
        FROM public.match_players mp JOIN public.memberships m ON m.user_id = mp.user_id AND m.club_id = v_club_id
        WHERE mp.match_id = p_match_id
    LOOP
        IF v_player.team = 'TEAM_A' THEN
            UPDATE public.match_players SET elo_before = v_player.elo_rating, elo_after = v_player.elo_rating + v_elo_result.change_a, elo_change = v_elo_result.change_a WHERE id = v_player.mp_id;
            UPDATE public.memberships SET elo_rating = elo_rating + v_elo_result.change_a WHERE club_id = v_club_id AND user_id = v_player.user_id;
            v_changes := array_append(v_changes, json_build_object('user_id', v_player.user_id, 'old_elo', v_player.elo_rating, 'new_elo', v_player.elo_rating + v_elo_result.change_a, 'change', v_elo_result.change_a));
        ELSE
            UPDATE public.match_players SET elo_before = v_player.elo_rating, elo_after = v_player.elo_rating + v_elo_result.change_b, elo_change = v_elo_result.change_b WHERE id = v_player.mp_id;
            UPDATE public.memberships SET elo_rating = elo_rating + v_elo_result.change_b WHERE club_id = v_club_id AND user_id = v_player.user_id;
            v_changes := array_append(v_changes, json_build_object('user_id', v_player.user_id, 'old_elo', v_player.elo_rating, 'new_elo', v_player.elo_rating + v_elo_result.change_b, 'change', v_elo_result.change_b));
        END IF;
    END LOOP;

    UPDATE public.matches SET status = 'APPROVED', approved_by = auth.uid(), approved_at = now() WHERE id = p_match_id;
    RETURN json_build_object('match_id', p_match_id, 'elo_changes', to_json(v_changes));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.get_financial_summary(
    p_club_id UUID,
    p_from_date DATE DEFAULT NULL,
    p_to_date DATE DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
    v_income BIGINT;
    v_expense BIGINT;
    v_count INTEGER;
BEGIN
    SELECT
        COALESCE(SUM(CASE WHEN type = 'INCOME' THEN amount ELSE 0 END), 0),
        COALESCE(SUM(CASE WHEN type = 'EXPENSE' THEN amount ELSE 0 END), 0),
        COUNT(*)
    INTO v_income, v_expense, v_count
    FROM public.transactions
    WHERE club_id = p_club_id
      AND (p_from_date IS NULL OR transaction_date >= p_from_date)
      AND (p_to_date IS NULL OR transaction_date <= p_to_date);

    RETURN json_build_object(
        'total_income', v_income,
        'total_expense', v_expense,
        'balance', v_income - v_expense,
        'transaction_count', v_count
    );
END;
$$ LANGUAGE plpgsql STABLE SECURITY INVOKER;

-- Function to get club member counts (bypasses RLS for discovery page)
CREATE OR REPLACE FUNCTION public.get_club_member_counts()
RETURNS TABLE(club_id UUID, member_count BIGINT) AS $$
  SELECT club_id, COUNT(*) as member_count
  FROM public.memberships
  WHERE status = 'ACTIVE'
  GROUP BY club_id;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Function to delete a club (admin only, bypasses RLS for cascading deletes)
CREATE OR REPLACE FUNCTION public.delete_club(p_club_id UUID)
RETURNS void AS $$
BEGIN
    -- Validate caller is admin of this club
    IF NOT EXISTS (
        SELECT 1 FROM public.memberships
        WHERE club_id = p_club_id AND user_id = auth.uid() AND role = 'ADMIN' AND status = 'ACTIVE'
    ) THEN
        RAISE EXCEPTION 'Only club admins can delete clubs';
    END IF;

    -- Delete match_players and match_sets for matches in this club
    DELETE FROM public.match_sets WHERE match_id IN (SELECT id FROM public.matches WHERE club_id = p_club_id);
    DELETE FROM public.match_players WHERE match_id IN (SELECT id FROM public.matches WHERE club_id = p_club_id);

    -- Delete matches, transactions, monthly_dues
    DELETE FROM public.matches WHERE club_id = p_club_id;
    DELETE FROM public.transactions WHERE club_id = p_club_id;
    DELETE FROM public.monthly_dues WHERE club_id = p_club_id;

    -- Delete the club (memberships cascade automatically)
    DELETE FROM public.clubs WHERE id = p_club_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
