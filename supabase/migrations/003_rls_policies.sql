-- ============================================================
-- Pickleball Club Manager - Row Level Security Policies
-- ============================================================

-- ============ PROFILES ============
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Mọi authenticated user đều xem được profiles (cho leaderboard, player chips)
CREATE POLICY "Authenticated users can view all profiles"
    ON public.profiles FOR SELECT
    TO authenticated
    USING (true);

-- User chỉ update được profile của mình
CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    TO authenticated
    USING ((SELECT auth.uid()) = id)
    WITH CHECK ((SELECT auth.uid()) = id);

-- ============ MATCHES ============
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;

-- Mọi authenticated user đều xem được matches
CREATE POLICY "Authenticated users can view all matches"
    ON public.matches FOR SELECT
    TO authenticated
    USING (true);

-- Insert matches thông qua database function (SECURITY DEFINER)
-- Không cho phép insert trực tiếp từ client
CREATE POLICY "No direct insert on matches"
    ON public.matches FOR INSERT
    TO authenticated
    WITH CHECK (false);

-- ============ MATCH_PLAYERS ============
ALTER TABLE public.match_players ENABLE ROW LEVEL SECURITY;

-- Mọi authenticated user đều xem được match_players
CREATE POLICY "Authenticated users can view all match_players"
    ON public.match_players FOR SELECT
    TO authenticated
    USING (true);

-- Insert thông qua database function
CREATE POLICY "No direct insert on match_players"
    ON public.match_players FOR INSERT
    TO authenticated
    WITH CHECK (false);

-- ============ TRANSACTIONS ============
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- Chỉ Admin mới xem được transactions
CREATE POLICY "Only admins can view transactions"
    ON public.transactions FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = (SELECT auth.uid())
            AND role = 'ADMIN'
        )
    );

-- Chỉ Admin mới tạo được transactions
CREATE POLICY "Only admins can insert transactions"
    ON public.transactions FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = (SELECT auth.uid())
            AND role = 'ADMIN'
        )
        AND created_by = (SELECT auth.uid())
    );

-- Chỉ Admin mới update/delete transactions
CREATE POLICY "Only admins can update transactions"
    ON public.transactions FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = (SELECT auth.uid())
            AND role = 'ADMIN'
        )
    );

CREATE POLICY "Only admins can delete transactions"
    ON public.transactions FOR DELETE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE id = (SELECT auth.uid())
            AND role = 'ADMIN'
        )
    );
