-- ============================================================
-- Migration 009: Updated record_match function
-- - Accepts sets scores, court, created_by
-- - Creates match with PENDING status (no ELO update yet)
-- - Any authenticated user can create a match for anyone
-- ============================================================

CREATE OR REPLACE FUNCTION public.record_match(
    p_mode public.match_mode,
    p_team_a_ids UUID[],
    p_team_b_ids UUID[],
    p_winner_team public.team_enum,
    p_played_at TIMESTAMPTZ DEFAULT now(),
    p_court TEXT DEFAULT NULL,
    p_sets JSON DEFAULT NULL
)
RETURNS JSON
AS $$
DECLARE
    v_match_id UUID;
    v_player_id UUID;
    v_elo INTEGER;
    v_set_record JSON;
    v_set_num SMALLINT;
BEGIN
    -- Validate: caller must be authenticated
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    -- Validate: correct number of players per mode
    IF p_mode = 'SINGLES' AND (array_length(p_team_a_ids, 1) != 1 OR array_length(p_team_b_ids, 1) != 1) THEN
        RAISE EXCEPTION 'Singles match requires exactly 1 player per team';
    END IF;
    IF p_mode = 'DOUBLES' AND (array_length(p_team_a_ids, 1) != 2 OR array_length(p_team_b_ids, 1) != 2) THEN
        RAISE EXCEPTION 'Doubles match requires exactly 2 players per team';
    END IF;

    -- Validate: all player IDs are distinct
    IF (SELECT COUNT(DISTINCT id) FROM unnest(p_team_a_ids || p_team_b_ids) AS id) !=
       array_length(p_team_a_ids, 1) + array_length(p_team_b_ids, 1) THEN
        RAISE EXCEPTION 'All player IDs must be distinct';
    END IF;

    -- Validate: all players exist
    IF (SELECT COUNT(*) FROM public.profiles WHERE id = ANY(p_team_a_ids || p_team_b_ids))
       != array_length(p_team_a_ids, 1) + array_length(p_team_b_ids, 1) THEN
        RAISE EXCEPTION 'One or more players not found';
    END IF;

    -- Create match record with PENDING status
    INSERT INTO public.matches (played_at, mode, status, court, created_by)
    VALUES (p_played_at, p_mode, 'PENDING', p_court, auth.uid())
    RETURNING id INTO v_match_id;

    -- Create match_players for Team A (ELO fields set to current, change = 0 until approved)
    FOREACH v_player_id IN ARRAY p_team_a_ids LOOP
        SELECT elo_rating INTO v_elo FROM public.profiles WHERE id = v_player_id;

        INSERT INTO public.match_players (match_id, user_id, team, is_winner, elo_before, elo_after, elo_change)
        VALUES (v_match_id, v_player_id, 'TEAM_A', (p_winner_team = 'TEAM_A'), v_elo, v_elo, 0);
    END LOOP;

    -- Create match_players for Team B
    FOREACH v_player_id IN ARRAY p_team_b_ids LOOP
        SELECT elo_rating INTO v_elo FROM public.profiles WHERE id = v_player_id;

        INSERT INTO public.match_players (match_id, user_id, team, is_winner, elo_before, elo_after, elo_change)
        VALUES (v_match_id, v_player_id, 'TEAM_B', (p_winner_team = 'TEAM_B'), v_elo, v_elo, 0);
    END LOOP;

    -- Insert set scores if provided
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

    RETURN json_build_object(
        'match_id', v_match_id,
        'status', 'PENDING',
        'elo_changes', '[]'::JSON
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- New function: approve_match (admin only)
-- Calculates and applies ELO changes, sets status to APPROVED
-- ============================================================

CREATE OR REPLACE FUNCTION public.approve_match(p_match_id UUID)
RETURNS JSON
AS $$
DECLARE
    v_match RECORD;
    v_team_a_avg INTEGER;
    v_team_b_avg INTEGER;
    v_elo_result RECORD;
    v_player RECORD;
    v_elo INTEGER;
    v_changes JSON[] := '{}';
    v_a_wins BOOLEAN;
    v_caller_role public.app_role;
BEGIN
    -- Validate: caller must be authenticated
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    -- Validate: caller must be admin
    SELECT role INTO v_caller_role FROM public.profiles WHERE id = auth.uid();
    IF v_caller_role != 'ADMIN' THEN
        RAISE EXCEPTION 'Only admins can approve matches';
    END IF;

    -- Get match
    SELECT * INTO v_match FROM public.matches WHERE id = p_match_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Match not found';
    END IF;

    IF v_match.status != 'PENDING' THEN
        RAISE EXCEPTION 'Match is not in PENDING status';
    END IF;

    -- Determine winner
    v_a_wins := EXISTS (
        SELECT 1 FROM public.match_players
        WHERE match_id = p_match_id AND team = 'TEAM_A' AND is_winner = true
    );

    -- Calculate team average ELOs (use current ELO at time of approval)
    SELECT ROUND(AVG(p.elo_rating))::INTEGER INTO v_team_a_avg
    FROM public.match_players mp
    JOIN public.profiles p ON p.id = mp.user_id
    WHERE mp.match_id = p_match_id AND mp.team = 'TEAM_A';

    SELECT ROUND(AVG(p.elo_rating))::INTEGER INTO v_team_b_avg
    FROM public.match_players mp
    JOIN public.profiles p ON p.id = mp.user_id
    WHERE mp.match_id = p_match_id AND mp.team = 'TEAM_B';

    -- Calculate ELO changes
    SELECT * INTO v_elo_result
    FROM public.calculate_elo(v_team_a_avg, v_team_b_avg, v_a_wins);

    -- Update match_players and profiles for all players
    FOR v_player IN
        SELECT mp.id AS mp_id, mp.user_id, mp.team, p.elo_rating
        FROM public.match_players mp
        JOIN public.profiles p ON p.id = mp.user_id
        WHERE mp.match_id = p_match_id
    LOOP
        IF v_player.team = 'TEAM_A' THEN
            UPDATE public.match_players
            SET elo_before = v_player.elo_rating,
                elo_after = v_player.elo_rating + v_elo_result.change_a,
                elo_change = v_elo_result.change_a
            WHERE id = v_player.mp_id;

            UPDATE public.profiles
            SET elo_rating = elo_rating + v_elo_result.change_a, updated_at = now()
            WHERE id = v_player.user_id;

            v_changes := array_append(v_changes, json_build_object(
                'user_id', v_player.user_id,
                'old_elo', v_player.elo_rating,
                'new_elo', v_player.elo_rating + v_elo_result.change_a,
                'change', v_elo_result.change_a
            ));
        ELSE
            UPDATE public.match_players
            SET elo_before = v_player.elo_rating,
                elo_after = v_player.elo_rating + v_elo_result.change_b,
                elo_change = v_elo_result.change_b
            WHERE id = v_player.mp_id;

            UPDATE public.profiles
            SET elo_rating = elo_rating + v_elo_result.change_b, updated_at = now()
            WHERE id = v_player.user_id;

            v_changes := array_append(v_changes, json_build_object(
                'user_id', v_player.user_id,
                'old_elo', v_player.elo_rating,
                'new_elo', v_player.elo_rating + v_elo_result.change_b,
                'change', v_elo_result.change_b
            ));
        END IF;
    END LOOP;

    -- Update match status
    UPDATE public.matches
    SET status = 'APPROVED', approved_by = auth.uid(), approved_at = now()
    WHERE id = p_match_id;

    RETURN json_build_object('match_id', p_match_id, 'elo_changes', to_json(v_changes));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- New function: reject_match (admin only)
-- ============================================================

CREATE OR REPLACE FUNCTION public.reject_match(p_match_id UUID)
RETURNS JSON
AS $$
DECLARE
    v_match RECORD;
    v_caller_role public.app_role;
BEGIN
    -- Validate: caller must be authenticated
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    -- Validate: caller must be admin
    SELECT role INTO v_caller_role FROM public.profiles WHERE id = auth.uid();
    IF v_caller_role != 'ADMIN' THEN
        RAISE EXCEPTION 'Only admins can reject matches';
    END IF;

    -- Get match
    SELECT * INTO v_match FROM public.matches WHERE id = p_match_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Match not found';
    END IF;

    IF v_match.status != 'PENDING' THEN
        RAISE EXCEPTION 'Match is not in PENDING status';
    END IF;

    -- Update match status
    UPDATE public.matches
    SET status = 'REJECTED', approved_by = auth.uid(), approved_at = now()
    WHERE id = p_match_id;

    RETURN json_build_object('match_id', p_match_id, 'status', 'REJECTED');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
