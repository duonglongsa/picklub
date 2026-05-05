-- Core ELO calculation function (pure logic, no side effects)
CREATE OR REPLACE FUNCTION public.calculate_elo(
    rating_a INTEGER,
    rating_b INTEGER,
    a_wins BOOLEAN,
    k_factor INTEGER DEFAULT 32
)
RETURNS TABLE(new_rating_a INTEGER, new_rating_b INTEGER, change_a INTEGER, change_b INTEGER)
AS $$
DECLARE
    expected_a DOUBLE PRECISION;
    expected_b DOUBLE PRECISION;
    score_a DOUBLE PRECISION;
    score_b DOUBLE PRECISION;
    delta_a INTEGER;
    delta_b INTEGER;
BEGIN
    -- Expected scores
    expected_a := 1.0 / (1.0 + power(10.0, (rating_b - rating_a)::DOUBLE PRECISION / 400.0));
    expected_b := 1.0 / (1.0 + power(10.0, (rating_a - rating_b)::DOUBLE PRECISION / 400.0));

    -- Actual scores
    IF a_wins THEN
        score_a := 1.0;
        score_b := 0.0;
    ELSE
        score_a := 0.0;
        score_b := 1.0;
    END IF;

    -- New ratings
    delta_a := ROUND(k_factor * (score_a - expected_a))::INTEGER;
    delta_b := ROUND(k_factor * (score_b - expected_b))::INTEGER;

    new_rating_a := rating_a + delta_a;
    new_rating_b := rating_b + delta_b;
    change_a := delta_a;
    change_b := delta_b;

    RETURN NEXT;
END;
$$ LANGUAGE plpgsql IMMUTABLE;
