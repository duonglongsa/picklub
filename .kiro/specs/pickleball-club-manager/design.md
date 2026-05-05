# Design Document: Pickleball Club Manager

## Overview

Pickleball Club Manager là ứng dụng web quản lý câu lạc bộ Pickleball KTUD, xây dựng trên nền tảng **Supabase** cho toàn bộ backend (Auth, Database, RLS, Database Functions) và **React** cho frontend. Hệ thống phục vụ hai nhóm người dùng: Member (thành viên) và Admin (quản trị viên).

### Mục tiêu kiến trúc

- **Supabase-centric**: Tận dụng tối đa Supabase Auth, PostgreSQL, Row Level Security, và Database Functions — giảm thiểu custom backend code
- **Serverless**: Không cần server riêng, mọi business logic chạy trong PostgreSQL functions hoặc Supabase Edge Functions
- **Type-safe**: Sử dụng TypeScript xuyên suốt, tận dụng auto-generated types từ Supabase CLI
- **Responsive**: Giao diện hoạt động tốt trên desktop, tablet, và mobile dựa trên mockup có sẵn

### Quyết định thiết kế chính

| Quyết định | Lựa chọn | Lý do |
|---|---|---|
| Authentication | Supabase Auth (email/password) | Tích hợp sẵn với RLS, JWT, session management |
| Database | Supabase PostgreSQL | Auto-generated REST API, realtime subscriptions |
| Authorization | Row Level Security (RLS) | Bảo mật ở tầng database, không phụ thuộc application code |
| ELO Calculation | PostgreSQL Database Function | Đảm bảo tính toàn vẹn dữ liệu, atomic transaction |
| Frontend | React + @supabase/supabase-js | Phù hợp với mockup hiện có, ecosystem phong phú |
| Styling | CSS (dựa trên mockup styles.css) | Tái sử dụng design system từ mockup |

## Architecture

### System Architecture Diagram

```mermaid
graph TB
    subgraph "Frontend - React SPA"
        UI[React Components]
        SC[Supabase Client<br/>@supabase/supabase-js]
        Router[React Router]
    end

    subgraph "Supabase Platform"
        Auth[Supabase Auth<br/>Email/Password]
        API[Auto-generated REST API<br/>PostgREST]
        RT[Realtime<br/>WebSocket]

        subgraph "PostgreSQL Database"
            Tables[(Tables<br/>profiles, matches,<br/>match_players, transactions)]
            RLS[Row Level Security<br/>Policies]
            DBFn[Database Functions<br/>calculate_elo,<br/>record_match]
            Triggers[Triggers<br/>on_auth_user_created]
        end
    end

    UI --> SC
    UI --> Router
    SC --> Auth
    SC --> API
    SC --> RT
    API --> RLS
    RLS --> Tables
    API --> DBFn
    Triggers --> Tables
```

### Request Flow

```mermaid
sequenceDiagram
    participant U as User (Browser)
    participant R as React App
    participant SC as Supabase Client
    participant SA as Supabase Auth
    participant API as PostgREST API
    participant RLS as RLS Policies
    participant DB as PostgreSQL

    U->>R: Action (login, record match, etc.)
    R->>SC: supabase.auth.signInWithPassword()
    SC->>SA: Authenticate
    SA-->>SC: JWT Token + Session
    SC-->>R: User session

    R->>SC: supabase.rpc('record_match', {...})
    SC->>API: POST /rpc/record_match (with JWT)
    API->>RLS: Check policies
    RLS->>DB: Execute function
    DB-->>API: Result
    API-->>SC: Response
    SC-->>R: Data
    R-->>U: Updated UI
```

### Kiến trúc phân tầng

1. **Presentation Layer** (React): UI components, routing, state management
2. **Client Layer** (@supabase/supabase-js): API calls, auth management, realtime subscriptions
3. **API Layer** (PostgREST): Auto-generated REST endpoints, RPC calls
4. **Security Layer** (RLS): Row-level access control dựa trên JWT claims
5. **Data Layer** (PostgreSQL): Tables, functions, triggers, constraints

## Components and Interfaces

### Frontend Components

```mermaid
graph TB
    subgraph "App Shell"
        App[App.tsx<br/>Router + Auth Provider]
        Sidebar[Sidebar]
        Topbar[Topbar]
        BottomNav[BottomNav<br/>Mobile only]
    end

    subgraph "Auth Pages"
        Login[LoginPage]
        Register[RegisterPage]
    end

    subgraph "Member Pages"
        Dashboard[Dashboard]
        Leaderboard[Leaderboard]
        RecordMatch[RecordMatchPage]
        History[HistoryPage]
        Profile[ProfilePage]
    end

    subgraph "Admin Pages"
        Finance[FinancePage]
        Report[ReportPage]
        AddTx[AddTransactionModal]
    end

    subgraph "Shared Components"
        PageHeader[PageHeader]
        StatTile[StatTile]
        Sparkline[Sparkline Chart]
        ScoreSets[ScoreSets]
        PlayerChip[PlayerChip]
        TierBadge[TierBadge]
    end

    App --> Login
    App --> Register
    App --> Sidebar
    App --> Topbar
    App --> BottomNav
    App --> Dashboard
    App --> Leaderboard
    App --> RecordMatch
    App --> History
    App --> Profile
    App --> Finance
    App --> Report
    Finance --> AddTx
```

### Supabase Client Interface

```typescript
// lib/supabase.ts
import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

export const supabase = createClient<Database>(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
)
```

### Auth Service Interface

```typescript
// services/auth.ts
interface AuthService {
  // Đăng ký tài khoản mới
  signUp(email: string, password: string, fullName: string): Promise<AuthResponse>

  // Đăng nhập
  signIn(email: string, password: string): Promise<AuthResponse>

  // Đăng xuất
  signOut(): Promise<void>

  // Lấy session hiện tại
  getSession(): Promise<Session | null>

  // Lắng nghe thay đổi auth state
  onAuthStateChange(callback: (event: AuthChangeEvent, session: Session | null) => void): Subscription
}
```

### Match Service Interface

```typescript
// services/matches.ts
interface MatchService {
  // Ghi nhận trận đấu (gọi database function)
  recordMatch(params: RecordMatchParams): Promise<RecordMatchResult>

  // Lấy lịch sử trận đấu của user
  getMatchHistory(userId: string, filters?: MatchFilters): Promise<MatchWithPlayers[]>

  // Lấy trận đấu gần nhất của CLB
  getRecentClubMatches(limit: number): Promise<MatchWithPlayers[]>
}

interface RecordMatchParams {
  mode: 'SINGLES' | 'DOUBLES'
  team_a_player_ids: string[]
  team_b_player_ids: string[]
  winner_team: 'TEAM_A' | 'TEAM_B'
  played_at: string
}

interface RecordMatchResult {
  match_id: string
  elo_changes: { user_id: string; old_elo: number; new_elo: number; change: number }[]
}
```

### Leaderboard Service Interface

```typescript
// services/leaderboard.ts
interface LeaderboardService {
  // Lấy bảng xếp hạng
  getLeaderboard(): Promise<LeaderboardEntry[]>

  // Lấy profile + stats của user
  getUserProfile(userId: string): Promise<UserProfileWithStats>
}

interface LeaderboardEntry {
  rank: number
  user_id: string
  full_name: string
  elo_rating: number
  total_matches: number
  wins: number
  losses: number
  win_rate: number
  current_streak: string
}
```

### Finance Service Interface

```typescript
// services/finance.ts
interface FinanceService {
  // Tạo giao dịch mới (Admin only — enforced by RLS)
  createTransaction(params: CreateTransactionParams): Promise<Transaction>

  // Lấy danh sách giao dịch với filters
  getTransactions(filters?: TransactionFilters): Promise<Transaction[]>

  // Lấy tổng hợp tài chính
  getFinancialSummary(): Promise<FinancialSummary>
}

interface CreateTransactionParams {
  description: string
  amount: number
  type: 'INCOME' | 'EXPENSE'
  category: string
  transaction_date: string
}

interface FinancialSummary {
  total_income: number
  total_expense: number
  balance: number
  transaction_count: number
}
```

## Data Models

### Database Schema

```mermaid
erDiagram
    auth_users ||--|| profiles : "1:1"
    profiles ||--o{ match_players : "plays in"
    matches ||--|{ match_players : "has players"
    profiles ||--o{ transactions : "created by"

    profiles {
        uuid id PK "references auth.users"
        text full_name "NOT NULL"
        text email "NOT NULL, UNIQUE"
        app_role role "DEFAULT 'MEMBER'"
        integer elo_rating "DEFAULT 1200"
        timestamptz created_at
        timestamptz updated_at
    }

    matches {
        uuid id PK "gen_random_uuid()"
        timestamptz played_at "NOT NULL"
        match_mode mode "SINGLES or DOUBLES"
        timestamptz created_at
    }

    match_players {
        uuid id PK "gen_random_uuid()"
        uuid match_id FK "NOT NULL"
        uuid user_id FK "NOT NULL"
        team_enum team "TEAM_A or TEAM_B"
        boolean is_winner "NOT NULL"
        integer elo_before
        integer elo_after
        integer elo_change
    }

    transactions {
        uuid id PK "gen_random_uuid()"
        text description "NOT NULL"
        bigint amount "NOT NULL, > 0"
        tx_type type "INCOME or EXPENSE"
        text category
        date transaction_date "NOT NULL"
        uuid created_by FK "NOT NULL"
        timestamptz created_at
    }
```

### Custom Types (Enums)

```sql
-- Custom enum types
CREATE TYPE public.app_role AS ENUM ('MEMBER', 'ADMIN');
CREATE TYPE public.match_mode AS ENUM ('SINGLES', 'DOUBLES');
CREATE TYPE public.team_enum AS ENUM ('TEAM_A', 'TEAM_B');
CREATE TYPE public.tx_type AS ENUM ('INCOME', 'EXPENSE');
```

### Table Definitions

```sql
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
```

### Trigger: Auto-create Profile on Sign Up

```sql
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, email, role, elo_rating)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
        NEW.email,
        'MEMBER',
        1200
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();
```

### Row Level Security Policies

```sql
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
```

### ELO Calculation Database Function

```sql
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
```

### Financial Summary Database Function

```sql
CREATE OR REPLACE FUNCTION public.get_financial_summary(
    p_from_date DATE DEFAULT NULL,
    p_to_date DATE DEFAULT NULL
)
RETURNS JSON
AS $$
DECLARE
    v_income BIGINT;
    v_expense BIGINT;
    v_count INTEGER;
BEGIN
    -- RLS already enforces admin-only access on transactions table
    SELECT
        COALESCE(SUM(CASE WHEN type = 'INCOME' THEN amount ELSE 0 END), 0),
        COALESCE(SUM(CASE WHEN type = 'EXPENSE' THEN amount ELSE 0 END), 0),
        COUNT(*)
    INTO v_income, v_expense, v_count
    FROM public.transactions
    WHERE (p_from_date IS NULL OR transaction_date >= p_from_date)
      AND (p_to_date IS NULL OR transaction_date <= p_to_date);

    RETURN json_build_object(
        'total_income', v_income,
        'total_expense', v_expense,
        'balance', v_income - v_expense,
        'transaction_count', v_count
    );
END;
$$ LANGUAGE plpgsql STABLE SECURITY INVOKER;
```

### Tier System (Frontend Logic)

```typescript
// utils/tiers.ts
export const TIERS = {
  bronze:   { label: 'Bronze',   className: 'tier-bronze',   min: 0,    max: 1199 },
  silver:   { label: 'Silver',   className: 'tier-silver',   min: 1200, max: 1399 },
  gold:     { label: 'Gold',     className: 'tier-gold',     min: 1400, max: 1599 },
  platinum: { label: 'Platinum', className: 'tier-platinum', min: 1600, max: 1799 },
  diamond:  { label: 'Diamond',  className: 'tier-diamond',  min: 1800, max: Infinity },
} as const

export type TierKey = keyof typeof TIERS

export function getTierForElo(elo: number): typeof TIERS[TierKey] {
  if (elo >= 1800) return TIERS.diamond
  if (elo >= 1600) return TIERS.platinum
  if (elo >= 1400) return TIERS.gold
  if (elo >= 1200) return TIERS.silver
  return TIERS.bronze
}
```


## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Registration invariant — new users always get MEMBER role and ELO 1200

*For any* user registration with any valid full_name, email, and password combination, the resulting profile record SHALL have `role = 'MEMBER'` and `elo_rating = 1200`, regardless of any metadata provided during registration.

**Validates: Requirements 1.4, 14.1, 14.3**

### Property 2: ELO expected score symmetry

*For any* two ELO ratings Ra and Rb (where both are non-negative integers), the expected scores E(a) and E(b) computed by the formula `E = 1 / (1 + 10^((R_opponent - R_own) / 400))` SHALL sum to exactly 1.0 (within floating-point tolerance), and each expected score SHALL be in the range (0, 1).

**Validates: Requirements 4.3, 5.5**

### Property 3: ELO zero-sum — total rating change is zero

*For any* match between two players (or two teams), the ELO change for the winner plus the ELO change for the loser SHALL sum to zero (within rounding tolerance of ±1). That is, the rating points gained by the winner are approximately equal to the points lost by the loser.

**Validates: Requirements 4.5, 5.7**

### Property 4: Doubles teammates receive identical ELO change

*For any* doubles match with teams of two players each, both players on the winning team SHALL receive the exact same ELO change, and both players on the losing team SHALL receive the exact same ELO change.

**Validates: Requirements 5.8**

### Property 5: Leaderboard is correctly ordered and complete

*For any* set of registered users, the leaderboard SHALL contain all users, be sorted by ELO rating in strictly descending order, and assign sequential ranks starting from 1 with no gaps.

**Validates: Requirements 6.2, 6.3, 6.5**

### Property 6: Profile statistics are consistent with match records

*For any* user with match history, the total match count SHALL equal the number of match_players records for that user, the win count SHALL equal the number of those records where `is_winner = true`, and the win rate SHALL equal `(wins / total) * 100`.

**Validates: Requirements 7.3, 7.4, 7.5**

### Property 7: Financial summary is consistent with transaction records

*For any* set of transactions, the total income SHALL equal the sum of amounts where `type = 'INCOME'`, the total expense SHALL equal the sum of amounts where `type = 'EXPENSE'`, and the balance SHALL equal `total_income - total_expense`.

**Validates: Requirements 9.4, 9.5, 9.6**

### Property 8: Transaction filtering preserves correctness

*For any* set of transactions and any type filter (INCOME or EXPENSE), all returned transactions SHALL have the specified type. *For any* date range filter [from_date, to_date], all returned transactions SHALL have `transaction_date` within that range (inclusive).

**Validates: Requirements 10.5, 10.6**

### Property 9: Match input validation rejects invalid submissions

*For any* match submission where player IDs contain duplicates, the system SHALL reject it. *For any* singles match submission with a number of players other than exactly 2 (1 per team), the system SHALL reject it. *For any* doubles match submission with a number of players other than exactly 4 (2 per team), the system SHALL reject it.

**Validates: Requirements 15.2, 15.3, 15.4**

### Property 10: Transaction data round-trip integrity

*For any* valid transaction created by an admin (with valid description, amount > 0, type in {INCOME, EXPENSE}, category, and transaction_date), the stored record SHALL contain exactly the same values as the input, and `created_by` SHALL equal the admin's user ID.

**Validates: Requirements 8.5**

## Error Handling

### Authentication Errors

| Lỗi | Nguyên nhân | Xử lý Frontend | HTTP Status |
|---|---|---|---|
| Email đã tồn tại | Đăng ký trùng email | Hiển thị thông báo "Email đã được sử dụng" | 422 |
| Sai email/mật khẩu | Đăng nhập thất bại | Hiển thị "Email hoặc mật khẩu không đúng" | 400 |
| Session hết hạn | JWT expired | Redirect về trang login | 401 |
| Chưa xác thực | Truy cập khi chưa login | Redirect về trang login | 401 |

### Authorization Errors

| Lỗi | Nguyên nhân | Xử lý Frontend | HTTP Status |
|---|---|---|---|
| Không có quyền Admin | Member truy cập trang tài chính | Hiển thị "Bạn không có quyền truy cập" hoặc ẩn menu | 403 (RLS) |
| RLS violation | Truy cập dữ liệu bị hạn chế | Hiển thị thông báo lỗi chung | 403 |

### Match Recording Errors

| Lỗi | Nguyên nhân | Xử lý Frontend | HTTP Status |
|---|---|---|---|
| Player not found | ID người chơi không tồn tại | Hiển thị "Không tìm thấy người chơi" | 400 |
| Duplicate players | Cùng người chơi ở 2 đội | Hiển thị "Người chơi không được trùng nhau" | 400 |
| Wrong player count | Sai số lượng người chơi cho loại trận | Hiển thị "Số người chơi không hợp lệ" | 400 |

### Transaction Errors

| Lỗi | Nguyên nhân | Xử lý Frontend | HTTP Status |
|---|---|---|---|
| Amount <= 0 | Số tiền không hợp lệ | Hiển thị "Số tiền phải lớn hơn 0" | 400 |
| Missing fields | Thiếu thông tin bắt buộc | Highlight field bị thiếu | 400 |

### Error Handling Strategy

```typescript
// lib/error-handler.ts
export function handleSupabaseError(error: PostgrestError | AuthError): string {
  // Auth errors
  if ('message' in error && error.message.includes('already registered')) {
    return 'Email đã được sử dụng'
  }
  if ('message' in error && error.message.includes('Invalid login credentials')) {
    return 'Email hoặc mật khẩu không đúng'
  }

  // RLS / permission errors
  if ('code' in error && error.code === '42501') {
    return 'Bạn không có quyền thực hiện thao tác này'
  }

  // Custom function errors (RAISE EXCEPTION)
  if ('message' in error) {
    const msg = error.message
    if (msg.includes('Singles match requires')) return 'Trận đơn cần đúng 1 người mỗi đội'
    if (msg.includes('Doubles match requires')) return 'Trận đôi cần đúng 2 người mỗi đội'
    if (msg.includes('All player IDs must be distinct')) return 'Người chơi không được trùng nhau'
    if (msg.includes('not found')) return 'Không tìm thấy người chơi'
  }

  // Check constraint violations
  if ('code' in error && error.code === '23514') {
    return 'Dữ liệu không hợp lệ'
  }

  return 'Đã xảy ra lỗi. Vui lòng thử lại.'
}
```

### Global Error Boundary

```typescript
// components/ErrorBoundary.tsx
// React Error Boundary bắt lỗi render, hiển thị fallback UI
// Kết hợp với toast notifications cho API errors
```

## Testing Strategy

### Testing Approach

Dự án sử dụng **dual testing approach**:

1. **Property-based tests** (PBT): Kiểm tra các tính chất phổ quát với nhiều input ngẫu nhiên
2. **Unit tests**: Kiểm tra các ví dụ cụ thể, edge cases, và error conditions
3. **Integration tests**: Kiểm tra tương tác với Supabase (auth, RLS, database functions)

### Property-Based Testing

**Library**: [fast-check](https://github.com/dubzzz/fast-check) (JavaScript/TypeScript PBT library)

**Configuration**:
- Minimum **100 iterations** per property test
- Mỗi test phải reference property tương ứng trong design document
- Tag format: `Feature: pickleball-club-manager, Property {number}: {property_text}`

**Testable Properties** (từ Correctness Properties section):

| Property | Test Target | Strategy |
|---|---|---|
| P1: Registration invariant | `handle_new_user` trigger logic | Generate random user metadata, verify role=MEMBER, elo=1200 |
| P2: ELO expected score symmetry | `calculate_elo` function | Generate random rating pairs, verify E(a)+E(b)≈1.0 |
| P3: ELO zero-sum | `calculate_elo` function | Generate random ratings + winner, verify change_a + change_b ≈ 0 |
| P4: Doubles equal change | `record_match` function | Generate random doubles matches, verify teammates get same change |
| P5: Leaderboard ordering | Leaderboard query/sort logic | Generate random user sets, verify sort + rank |
| P6: Profile stats consistency | Stats calculation logic | Generate random match records, verify counts |
| P7: Financial summary | `get_financial_summary` function | Generate random transactions, verify sums |
| P8: Transaction filtering | Filter logic | Generate random transactions + filters, verify results |
| P9: Match validation | `record_match` validation | Generate invalid inputs, verify rejection |
| P10: Transaction round-trip | Transaction CRUD | Generate valid transactions, verify stored data matches |

### Unit Tests

- Tier classification logic (`getTierForElo`)
- VND formatting functions
- Date formatting functions
- Error message mapping
- Component rendering (specific examples)

### Integration Tests

- Supabase Auth flow (sign up → sign in → sign out)
- RLS policy enforcement (admin vs member access)
- `record_match` database function end-to-end
- `get_financial_summary` database function
- Trigger `on_auth_user_created` execution

### Test File Structure

```
src/
├── __tests__/
│   ├── properties/           # Property-based tests
│   │   ├── elo.property.test.ts
│   │   ├── leaderboard.property.test.ts
│   │   ├── finance.property.test.ts
│   │   ├── match-validation.property.test.ts
│   │   └── registration.property.test.ts
│   ├── unit/                 # Unit tests
│   │   ├── tiers.test.ts
│   │   ├── formatters.test.ts
│   │   └── error-handler.test.ts
│   └── integration/          # Integration tests (Supabase)
│       ├── auth.integration.test.ts
│       ├── rls.integration.test.ts
│       ├── match-recording.integration.test.ts
│       └── finance.integration.test.ts
```

### Test Runner

- **Vitest** for unit and property-based tests
- **fast-check** for property-based test generation
- Integration tests run against a local Supabase instance (`supabase start`)
