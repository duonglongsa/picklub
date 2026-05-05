-- ============================================================
-- Pickleball Club Manager - Initial Schema Migration
-- ============================================================

-- Custom enum types
CREATE TYPE public.app_role AS ENUM ('MEMBER', 'ADMIN');
CREATE TYPE public.match_mode AS ENUM ('SINGLES', 'DOUBLES');
CREATE TYPE public.team_enum AS ENUM ('TEAM_A', 'TEAM_B');
CREATE TYPE public.tx_type AS ENUM ('INCOME', 'EXPENSE');

-- Profiles table (extends auth.users)
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    role public.app_role NOT NULL DEFAULT 'MEMBER',
    elo_rating INTEGER NOT NULL DEFAULT 1200,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT elo_rating_non_negative CHECK (elo_rating >= 0)
);

-- Matches table
CREATE TABLE public.matches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    played_at TIMESTAMPTZ NOT NULL,
    mode public.match_mode NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Match players junction table
CREATE TABLE public.match_players (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    team public.team_enum NOT NULL,
    is_winner BOOLEAN NOT NULL,
    elo_before INTEGER NOT NULL,
    elo_after INTEGER NOT NULL,
    elo_change INTEGER NOT NULL,
    UNIQUE(match_id, user_id)
);

-- Transactions table
CREATE TABLE public.transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    description TEXT NOT NULL,
    amount BIGINT NOT NULL,
    type public.tx_type NOT NULL,
    category TEXT,
    transaction_date DATE NOT NULL,
    created_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT amount_positive CHECK (amount > 0)
);

-- Indexes
CREATE INDEX idx_match_players_user_id ON public.match_players(user_id);
CREATE INDEX idx_match_players_match_id ON public.match_players(match_id);
CREATE INDEX idx_matches_played_at ON public.matches(played_at DESC);
CREATE INDEX idx_transactions_date ON public.transactions(transaction_date DESC);
CREATE INDEX idx_transactions_type ON public.transactions(type);
CREATE INDEX idx_profiles_elo ON public.profiles(elo_rating DESC);
