-- Record match function (atomic transaction)
CREATE OR REPLACE FUNCTION public.record_match(
    p_mode public.match_mode,
    p_team_a_ids UUID[],
    p_team_b_ids UUID[],
    p_winner_team public.team_enum,
    p_played_at TIMESTAMPTZ DEFAULT now()
)
RETURNS JSON
AS $$
DECLARE
    v_match_id UUID;
    v_team_a_avg INTEGER;
    v_team_b_avg INTEGER;
    v_elo_result RECORD;
    v_player_id UUID;
    v_elo INTEGER;
    v_changes JSON[] := '{}';
    v_a_wins BOOLEAN;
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

    -- Calculate team average ELOs
    SELECT ROUND(AVG(elo_rating))::INTEGER INTO v_team_a_avg
    FROM public.profiles WHERE id = ANY(p_team_a_ids);

    SELECT ROUND(AVG(elo_rating))::INTEGER INTO v_team_b_avg
    FROM public.profiles WHERE id = ANY(p_team_b_ids);

    -- Determine winner
    v_a_wins := (p_winner_team = 'TEAM_A');

    -- Calculate ELO changes using team averages
    SELECT * INTO v_elo_result
    FROM public.calculate_elo(v_team_a_avg, v_team_b_avg, v_a_wins);

    -- Create match record
    INSERT INTO public.matches (played_at, mode)
    VALUES (p_played_at, p_mode)
    RETURNING id INTO v_match_id;

    -- Create match_players and update ELOs for Team A
    FOREACH v_player_id IN ARRAY p_team_a_ids LOOP
        SELECT elo_rating INTO v_elo FROM public.profiles WHERE id = v_player_id;

        INSERT INTO public.match_players (match_id, user_id, team, is_winner, elo_before, elo_after, elo_change)
        VALUES (v_match_id, v_player_id, 'TEAM_A', v_a_wins, v_elo, v_elo + v_elo_result.change_a, v_elo_result.change_a);

        UPDATE public.profiles SET elo_rating = elo_rating + v_elo_result.change_a, updated_at = now()
        WHERE id = v_player_id;

        v_changes := array_append(v_changes, json_build_object(
            'user_id', v_player_id, 'old_elo', v_elo,
            'new_elo', v_elo + v_elo_result.change_a, 'change', v_elo_result.change_a
        ));
    END LOOP;

    -- Create match_players and update ELOs for Team B
    FOREACH v_player_id IN ARRAY p_team_b_ids LOOP
        SELECT elo_rating INTO v_elo FROM public.profiles WHERE id = v_player_id;

        INSERT INTO public.match_players (match_id, user_id, team, is_winner, elo_before, elo_after, elo_change)
        VALUES (v_match_id, v_player_id, 'TEAM_B', NOT v_a_wins, v_elo, v_elo + v_elo_result.change_b, v_elo_result.change_b);

        UPDATE public.profiles SET elo_rating = elo_rating + v_elo_result.change_b, updated_at = now()
        WHERE id = v_player_id;

        v_changes := array_append(v_changes, json_build_object(
            'user_id', v_player_id, 'old_elo', v_elo,
            'new_elo', v_elo + v_elo_result.change_b, 'change', v_elo_result.change_b
        ));
    END LOOP;

    RETURN json_build_object('match_id', v_match_id, 'elo_changes', to_json(v_changes));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
