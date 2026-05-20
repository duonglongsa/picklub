# Design Document: Multi-Club Management

## Overview

Tính năng Multi-Club Management mở rộng hệ thống KTUD Pickleball từ mô hình đơn câu lạc bộ sang hỗ trợ nhiều câu lạc bộ. Mỗi câu lạc bộ hoạt động như một đơn vị độc lập với ELO riêng, trận đấu riêng, tài chính riêng, và bảng xếp hạng riêng. Thành viên có thể tham gia nhiều câu lạc bộ đồng thời với vai trò khác nhau.

### Mục tiêu kiến trúc

- **Club-scoped data**: Mọi dữ liệu (matches, transactions, ELO) đều thuộc về một club cụ thể
- **Backward compatible**: Migration không gây mất dữ liệu, hệ thống hoạt động bình thường cho users hiện tại
- **RLS-enforced isolation**: Data isolation được thực thi ở tầng database, không phụ thuộc application code
- **Minimal frontend disruption**: Thêm ClubContext wrapper, các service nhận `clubId` parameter

### Quyết định thiết kế chính

| Quyết định | Lựa chọn | Lý do |
|---|---|---|
| Club-scoped ELO | Lưu trong `memberships.elo_rating` | Mỗi club có ELO riêng, không dùng `profiles.elo_rating` nữa |
| Membership model | Separate `memberships` table | Linh hoạt cho status (ACTIVE/PENDING/INVITED), role per club |
| Active club state | React Context + localStorage | Persist across sessions, accessible everywhere |
| Data scoping | `club_id` FK trên matches, transactions | RLS policies filter theo club membership |
| Migration strategy | Default club + backfill | Preserve all existing data, zero downtime |
| Role model | Per-club role in memberships | Một user có thể là ADMIN ở club A, MEMBER ở club B |

## Architecture

### System Architecture Diagram

```mermaid
graph TB
    subgraph "Frontend - React SPA"
        UI[React Components]
        ClubCtx[ClubContext<br/>Active Club State]
        AuthCtx[AuthContext<br/>User + Profile]
        SC[Supabase Client]
        Router[React Router]
    end

    subgraph "Supabase Platform"
        Auth[Supabase Auth]
        API[PostgREST API]

        subgraph "PostgreSQL Database"
            Tables[(Tables<br/>clubs, memberships,<br/>matches, transactions)]
            RLS[Row Level Security<br/>Club-scoped policies]
            DBFn[Database Functions<br/>record_match_v3,<br/>approve_match_v2]
        end
    end

    UI --> ClubCtx
    UI --> AuthCtx
    ClubCtx --> SC
    AuthCtx --> SC
    SC --> Auth
    SC --> API
    API --> RLS
    RLS --> Tables
    API --> DBFn
```

### Club Selection Flow

```mermaid
sequenceDiagram
    participant U as User
    participant App as React App
    participant CC as ClubContext
    participant SB as Supabase

    U->>App: Login
    App->>SB: Fetch user memberships
    SB-->>App: List of clubs (ACTIVE memberships)
    App->>CC: Set clubs list
    
    alt Has saved active club in localStorage
        CC->>CC: Restore active club
    else Has clubs but no saved
        CC->>CC: Set first club as active
    else No clubs
        App->>U: Show create/join prompt
    end

    U->>App: Select different club
    App->>CC: setActiveClub(clubId)
    CC->>CC: Save to localStorage
    CC->>App: Trigger re-render
    App->>SB: Reload scoped data (leaderboard, matches, etc.)
```

### Data Scoping Architecture

```mermaid
graph LR
    subgraph "Club A"
        MA[Matches A]
        TA[Transactions A]
        LA[Leaderboard A]
        EA[ELO Ratings A]
    end

    subgraph "Club B"
        MB[Matches B]
        TB[Transactions B]
        LB[Leaderboard B]
        EB[ELO Ratings B]
    end

    User((User)) --> |Active Club = A| MA
    User --> |Active Club = A| TA
    User --> |Active Club = A| LA
    User --> |Switch to B| MB
    User --> |Switch to B| TB
    User --> |Switch to B| LB
```

## Components and Interfaces

### New Frontend Components

```mermaid
graph TB
    subgraph "New Components"
        ClubSelector[ClubSelector<br/>Dropdown in Sidebar/Topbar]
        ClubDiscovery[ClubDiscoveryPage<br/>Browse & join clubs]
        ClubCreate[CreateClubModal<br/>Create new club]
        MemberMgmt[MemberManagementPage<br/>Admin: manage members]
        InviteModal[InviteMemberModal<br/>Admin: invite by email]
        PendingList[PendingRequestsList<br/>Admin: approve/reject]
        NoClubPrompt[NoClubPrompt<br/>Create or join]
    end

    subgraph "New Contexts"
        ClubContext[ClubContext<br/>activeClub, clubs, setActiveClub]
    end

    subgraph "New Services"
        ClubService[clubs.ts<br/>CRUD operations]
        MembershipService[memberships.ts<br/>Join, invite, leave, manage]
    end
```

### ClubContext Interface

```typescript
// src/contexts/ClubContext.tsx
export interface Club {
  id: string
  name: string
  created_by: string
  created_at: string
}

export interface Membership {
  id: string
  club_id: string
  user_id: string
  role: 'MEMBER' | 'ADMIN'
  status: 'ACTIVE' | 'PENDING' | 'INVITED'
  elo_rating: number
  joined_at: string
}

export interface ClubWithMembership {
  club: Club
  membership: Membership
}

export interface ClubContextType {
  clubs: ClubWithMembership[]
  activeClub: ClubWithMembership | null
  loading: boolean
  setActiveClub: (clubId: string) => void
  refreshClubs: () => Promise<void>
  isAdmin: boolean // shortcut: activeClub.membership.role === 'ADMIN'
}
```

### Club Service Interface

```typescript
// src/services/clubs.ts
export interface CreateClubParams {
  name: string
}

export interface ClubWithMemberCount {
  id: string
  name: string
  member_count: number
  created_at: string
}

// Create a new club (creator becomes ADMIN)
export async function createClub(params: CreateClubParams): Promise<Club>

// Get all clubs for discovery (public listing)
export async function discoverClubs(): Promise<ClubWithMemberCount[]>

// Get club details with member count
export async function getClubDetails(clubId: string): Promise<ClubWithMemberCount>
```

### Membership Service Interface

```typescript
// src/services/memberships.ts
export interface MemberWithProfile {
  membership_id: string
  user_id: string
  full_name: string
  email: string
  role: 'MEMBER' | 'ADMIN'
  status: 'ACTIVE' | 'PENDING' | 'INVITED'
  elo_rating: number
  joined_at: string
}

// Get user's active memberships (for ClubContext)
export async function getUserMemberships(userId: string): Promise<ClubWithMembership[]>

// Request to join a club
export async function requestJoin(clubId: string): Promise<Membership>

// Accept an invitation
export async function acceptInvitation(membershipId: string): Promise<Membership>

// Decline an invitation
export async function declineInvitation(membershipId: string): Promise<void>

// Leave a club voluntarily
export async function leaveClub(clubId: string): Promise<void>

// Admin: get all members of a club
export async function getClubMembers(clubId: string): Promise<MemberWithProfile[]>

// Admin: get pending requests
export async function getPendingRequests(clubId: string): Promise<MemberWithProfile[]>

// Admin: approve a join request
export async function approveRequest(membershipId: string): Promise<Membership>

// Admin: reject a join request
export async function rejectRequest(membershipId: string): Promise<void>

// Admin: invite a user by email
export async function inviteMember(clubId: string, email: string): Promise<Membership>

// Admin: remove a member
export async function removeMember(membershipId: string): Promise<void>

// Admin: change member role
export async function changeMemberRole(
  membershipId: string, 
  newRole: 'MEMBER' | 'ADMIN'
): Promise<Membership>
```

### Updated Service Interfaces

All existing services gain a `clubId` parameter:

```typescript
// src/services/leaderboard.ts — updated signatures
export async function getLeaderboard(clubId: string): Promise<LeaderboardEntry[]>
export async function getUserProfile(userId: string, clubId: string): Promise<UserProfileWithStats>
export async function getMembers(clubId: string): Promise<MemberWithProfile[]>
export async function getEloHistory(clubId: string, limit?: number): Promise<Map<string, ...>>

// src/services/matches.ts — updated signatures
export async function recordMatch(params: RecordMatchParams & { clubId: string }): Promise<RecordMatchResult>
export async function getMatchHistory(userId: string, clubId: string, filters?: MatchFilters): Promise<MatchWithPlayers[]>
export async function getPendingMatches(clubId: string): Promise<MatchWithPlayers[]>
export async function getRecentClubMatches(clubId: string, limit: number): Promise<MatchWithPlayers[]>

// src/services/finance.ts — updated signatures
export async function createTransaction(params: CreateTransactionParams & { clubId: string }): Promise<Transaction>
export async function getTransactions(clubId: string, filters?: TransactionFilters): Promise<Transaction[]>
export async function getFinancialSummary(clubId: string, fromDate?: string, toDate?: string): Promise<FinancialSummary>
```

### Route Changes

```typescript
// src/App.tsx — new routes
<Route path="/clubs" element={<ClubDiscoveryPage />} />
<Route path="/clubs/create" element={<CreateClubPage />} />
<Route path="/members" element={<MemberManagementPage />} />  // Admin only
```

### Component Updates

- **Sidebar.tsx**: Add `ClubSelector` component above nav items
- **Topbar.tsx**: Show active club name, add club switcher on mobile
- **ProtectedRoute.tsx**: Wrap children with `ClubProvider`
- **AdminRoute.tsx**: Check `isAdmin` from ClubContext instead of profile.role

## Data Models

### New Database Schema

```mermaid
erDiagram
    clubs ||--|{ memberships : "has members"
    profiles ||--|{ memberships : "belongs to clubs"
    clubs ||--o{ matches : "contains"
    clubs ||--o{ transactions : "contains"
    clubs ||--o{ monthly_dues : "tracks dues"

    clubs {
        uuid id PK "gen_random_uuid()"
        text name "NOT NULL, max 100 chars"
        uuid created_by FK "references profiles"
        timestamptz created_at "DEFAULT now()"
    }

    memberships {
        uuid id PK "gen_random_uuid()"
        uuid club_id FK "NOT NULL"
        uuid user_id FK "NOT NULL"
        membership_role role "MEMBER or ADMIN"
        membership_status status "ACTIVE, PENDING, INVITED"
        integer elo_rating "DEFAULT 1200"
        timestamptz joined_at "DEFAULT now()"
        UNIQUE club_id_user_id "club_id, user_id"
    }

    matches {
        uuid id PK
        uuid club_id FK "NOT NULL (new column)"
        timestamptz played_at
        match_mode mode
        match_status status
    }

    transactions {
        uuid id PK
        uuid club_id FK "NOT NULL (new column)"
        text description
        bigint amount
        tx_type type
    }

    monthly_dues {
        uuid id PK
        uuid club_id FK "NOT NULL (new column)"
        uuid user_id FK
        date month
        text status
    }
```

### New Table Definitions

```sql
-- Membership status enum
CREATE TYPE public.membership_status AS ENUM ('ACTIVE', 'PENDING', 'INVITED');

-- Membership role enum (separate from app_role to avoid confusion)
CREATE TYPE public.membership_role AS ENUM ('MEMBER', 'ADMIN');

-- Clubs table
CREATE TABLE public.clubs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    created_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT club_name_length CHECK (char_length(name) > 0 AND char_length(name) <= 100)
);

-- Memberships table (links users to clubs with role and ELO)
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

-- Indexes for memberships
CREATE INDEX idx_memberships_club_id ON public.memberships(club_id);
CREATE INDEX idx_memberships_user_id ON public.memberships(user_id);
CREATE INDEX idx_memberships_club_status ON public.memberships(club_id, status);
CREATE INDEX idx_memberships_club_elo ON public.memberships(club_id, elo_rating DESC);
```

### Schema Modifications to Existing Tables

```sql
-- Add club_id to matches
ALTER TABLE public.matches ADD COLUMN club_id UUID REFERENCES public.clubs(id);
CREATE INDEX idx_matches_club_id ON public.matches(club_id);

-- Add club_id to transactions
ALTER TABLE public.transactions ADD COLUMN club_id UUID REFERENCES public.clubs(id);
CREATE INDEX idx_transactions_club_id ON public.transactions(club_id);

-- Add club_id to monthly_dues
ALTER TABLE public.monthly_dues ADD COLUMN club_id UUID REFERENCES public.clubs(id);
CREATE INDEX idx_monthly_dues_club_id ON public.monthly_dues(club_id);
```

### Migration Strategy (018_multi_club.sql)

```sql
-- 1. Create new types and tables (clubs, memberships)
-- 2. Create default club from existing data
-- 3. Create memberships for all existing users (preserving role + ELO)
-- 4. Add club_id columns to matches, transactions, monthly_dues
-- 5. Backfill club_id with default club ID
-- 6. Set club_id to NOT NULL after backfill
-- 7. Drop old RLS policies
-- 8. Create new club-scoped RLS policies
-- 9. Update database functions (record_match, approve_match, etc.)
```

### RLS Policies (Club-Scoped)

```sql
-- ============ CLUBS ============
ALTER TABLE public.clubs ENABLE ROW LEVEL SECURITY;

-- All authenticated users can view clubs (for discovery)
CREATE POLICY "Anyone can view clubs"
    ON public.clubs FOR SELECT
    TO authenticated
    USING (true);

-- Any authenticated user can create a club
CREATE POLICY "Authenticated users can create clubs"
    ON public.clubs FOR INSERT
    TO authenticated
    WITH CHECK (created_by = auth.uid());

-- ============ MEMBERSHIPS ============
ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;

-- Users can see memberships of clubs they belong to
CREATE POLICY "Members can view club memberships"
    ON public.memberships FOR SELECT
    TO authenticated
    USING (
        club_id IN (
            SELECT club_id FROM public.memberships
            WHERE user_id = auth.uid() AND status = 'ACTIVE'
        )
        OR user_id = auth.uid()  -- Can always see own memberships
    );

-- Users can insert their own PENDING membership (join request)
CREATE POLICY "Users can request to join clubs"
    ON public.memberships FOR INSERT
    TO authenticated
    WITH CHECK (
        user_id = auth.uid() AND status = 'PENDING'
    );

-- Club admins can manage memberships, users can manage their own invitations
CREATE POLICY "Admins manage memberships, users manage own"
    ON public.memberships FOR UPDATE
    TO authenticated
    USING (
        -- Club admin
        EXISTS (
            SELECT 1 FROM public.memberships
            WHERE club_id = memberships.club_id
            AND user_id = auth.uid()
            AND role = 'ADMIN'
            AND status = 'ACTIVE'
        )
        -- Or user managing their own invitation
        OR (user_id = auth.uid() AND status = 'INVITED')
    );

-- Club admins can delete memberships, users can delete own
CREATE POLICY "Admins or self can delete memberships"
    ON public.memberships FOR DELETE
    TO authenticated
    USING (
        -- Club admin
        EXISTS (
            SELECT 1 FROM public.memberships m2
            WHERE m2.club_id = memberships.club_id
            AND m2.user_id = auth.uid()
            AND m2.role = 'ADMIN'
            AND m2.status = 'ACTIVE'
        )
        -- Or user leaving voluntarily
        OR user_id = auth.uid()
    );

-- ============ MATCHES (updated) ============
-- Replace existing policies with club-scoped ones
CREATE POLICY "Club members can view club matches"
    ON public.matches FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.memberships
            WHERE club_id = matches.club_id
            AND user_id = auth.uid()
            AND status = 'ACTIVE'
        )
    );

-- ============ TRANSACTIONS (updated) ============
-- Only club admins can view/manage transactions
CREATE POLICY "Club admins can view club transactions"
    ON public.transactions FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.memberships
            WHERE club_id = transactions.club_id
            AND user_id = auth.uid()
            AND role = 'ADMIN'
            AND status = 'ACTIVE'
        )
    );

CREATE POLICY "Club admins can insert club transactions"
    ON public.transactions FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.memberships
            WHERE club_id = transactions.club_id
            AND user_id = auth.uid()
            AND role = 'ADMIN'
            AND status = 'ACTIVE'
        )
        AND created_by = auth.uid()
    );

CREATE POLICY "Club admins can update club transactions"
    ON public.transactions FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.memberships
            WHERE club_id = transactions.club_id
            AND user_id = auth.uid()
            AND role = 'ADMIN'
            AND status = 'ACTIVE'
        )
    );

CREATE POLICY "Club admins can delete club transactions"
    ON public.transactions FOR DELETE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.memberships
            WHERE club_id = transactions.club_id
            AND user_id = auth.uid()
            AND role = 'ADMIN'
            AND status = 'ACTIVE'
        )
    );
```

### Updated Database Functions

```sql
-- record_match_v3: adds club_id parameter, validates membership, uses club ELO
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
RETURNS JSON AS $
DECLARE
    v_match_id UUID;
    v_player_id UUID;
    v_elo INTEGER;
    v_set_record JSON;
BEGIN
    -- Validate: caller must be authenticated
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    -- Validate: caller must be ACTIVE member of the club
    IF NOT EXISTS (
        SELECT 1 FROM public.memberships
        WHERE club_id = p_club_id AND user_id = auth.uid() AND status = 'ACTIVE'
    ) THEN
        RAISE EXCEPTION 'Not a member of this club';
    END IF;

    -- Validate: all players must be ACTIVE members of the club
    IF (SELECT COUNT(*) FROM public.memberships 
        WHERE club_id = p_club_id 
        AND user_id = ANY(p_team_a_ids || p_team_b_ids) 
        AND status = 'ACTIVE')
       != array_length(p_team_a_ids, 1) + array_length(p_team_b_ids, 1) THEN
        RAISE EXCEPTION 'One or more players are not active members of this club';
    END IF;

    -- ... (existing validations for mode, distinct players) ...

    -- Create match with club_id
    INSERT INTO public.matches (played_at, mode, status, court, created_by, club_id)
    VALUES (p_played_at, p_mode, 'PENDING', p_court, auth.uid(), p_club_id)
    RETURNING id INTO v_match_id;

    -- Create match_players using CLUB ELO (from memberships table)
    FOREACH v_player_id IN ARRAY p_team_a_ids LOOP
        SELECT elo_rating INTO v_elo FROM public.memberships 
        WHERE club_id = p_club_id AND user_id = v_player_id AND status = 'ACTIVE';

        INSERT INTO public.match_players (match_id, user_id, team, is_winner, elo_before, elo_after, elo_change)
        VALUES (v_match_id, v_player_id, 'TEAM_A', (p_winner_team = 'TEAM_A'), v_elo, v_elo, 0);
    END LOOP;

    -- ... (same for Team B, sets insertion) ...

    RETURN json_build_object('match_id', v_match_id, 'status', 'PENDING', 'elo_changes', '[]'::JSON);
END;
$ LANGUAGE plpgsql SECURITY DEFINER;

-- approve_match_v2: uses club ELO from memberships
CREATE OR REPLACE FUNCTION public.approve_match(p_match_id UUID)
RETURNS JSON AS $
DECLARE
    v_match RECORD;
    v_club_id UUID;
    v_elo_result RECORD;
    v_player RECORD;
    v_team_a_avg INTEGER;
    v_team_b_avg INTEGER;
    v_a_wins BOOLEAN;
    v_changes JSON[] := '{}';
BEGIN
    -- Get match and club_id
    SELECT * INTO v_match FROM public.matches WHERE id = p_match_id;
    v_club_id := v_match.club_id;

    -- Validate: caller must be ADMIN of this club
    IF NOT EXISTS (
        SELECT 1 FROM public.memberships
        WHERE club_id = v_club_id AND user_id = auth.uid() 
        AND role = 'ADMIN' AND status = 'ACTIVE'
    ) THEN
        RAISE EXCEPTION 'Only club admins can approve matches';
    END IF;

    -- Calculate ELO using club-scoped ratings from memberships
    SELECT ROUND(AVG(m.elo_rating))::INTEGER INTO v_team_a_avg
    FROM public.match_players mp
    JOIN public.memberships m ON m.user_id = mp.user_id AND m.club_id = v_club_id
    WHERE mp.match_id = p_match_id AND mp.team = 'TEAM_A';

    -- ... (calculate, update memberships.elo_rating instead of profiles.elo_rating) ...

    -- Update memberships ELO (not profiles)
    FOR v_player IN
        SELECT mp.id AS mp_id, mp.user_id, mp.team, m.elo_rating
        FROM public.match_players mp
        JOIN public.memberships m ON m.user_id = mp.user_id AND m.club_id = v_club_id
        WHERE mp.match_id = p_match_id
    LOOP
        -- Update membership ELO
        UPDATE public.memberships 
        SET elo_rating = elo_rating + (CASE WHEN v_player.team = 'TEAM_A' THEN v_elo_result.change_a ELSE v_elo_result.change_b END)
        WHERE club_id = v_club_id AND user_id = v_player.user_id;

        -- Update match_players record
        -- ...
    END LOOP;

    UPDATE public.matches SET status = 'APPROVED', approved_by = auth.uid(), approved_at = now()
    WHERE id = p_match_id;

    RETURN json_build_object('match_id', p_match_id, 'elo_changes', to_json(v_changes));
END;
$ LANGUAGE plpgsql SECURITY DEFINER;
```

### TypeScript Type Updates

```typescript
// src/lib/database.types.ts — new types
export type MembershipStatus = 'ACTIVE' | 'PENDING' | 'INVITED'
export type MembershipRole = 'MEMBER' | 'ADMIN'

export interface Club {
  id: string
  name: string
  created_by: string
  created_at: string
}

export interface Membership {
  id: string
  club_id: string
  user_id: string
  role: MembershipRole
  status: MembershipStatus
  elo_rating: number
  joined_at: string
}
```



## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Membership creation sets correct role and status per path

*For any* club creation, the creator's membership SHALL have role=ADMIN and status=ACTIVE. *For any* join request, the resulting membership SHALL have role=MEMBER and status=PENDING. *For any* invitation, the resulting membership SHALL have role=MEMBER and status=INVITED.

**Validates: Requirements 1.2, 3.1, 5.1**

### Property 2: Club name validation rejects invalid inputs

*For any* string that is empty or has length exceeding 100 characters, club creation SHALL fail with a validation error and no club record SHALL be created.

**Validates: Requirements 1.4**

### Property 3: Club list returns only ACTIVE memberships

*For any* user with a mix of ACTIVE, PENDING, and INVITED memberships across multiple clubs, the club list query SHALL return only clubs where the user has status=ACTIVE.

**Validates: Requirements 2.1**

### Property 4: Duplicate membership prevention

*For any* user who already has a membership (ACTIVE, PENDING, or INVITED) in a club, attempting to create another membership in the same club (via join request or invitation) SHALL fail with an error.

**Validates: Requirements 3.2, 5.2**

### Property 5: ELO initialization on ACTIVE transition

*For any* membership that transitions to status=ACTIVE (whether from PENDING via approval, or from INVITED via acceptance), the elo_rating SHALL be 1200.

**Validates: Requirements 4.3, 5.6, 8.1**

### Property 6: Membership status transitions are correct

*For any* PENDING membership that is approved, the status SHALL become ACTIVE. *For any* INVITED membership that is accepted, the status SHALL become ACTIVE. *For any* PENDING membership that is rejected, the record SHALL be deleted. *For any* INVITED membership that is declined, the record SHALL be deleted.

**Validates: Requirements 4.2, 4.4, 5.5, 5.7**

### Property 7: Club-scoped authorization enforcement

*For any* user who has role=MEMBER (not ADMIN) in a specific club, attempting to perform admin actions (approve/reject requests, invite members, remove members, change roles, create transactions) in that club SHALL return an authorization error — even if the user is ADMIN in a different club.

**Validates: Requirements 4.5, 5.8, 6.4, 10.4, 10.5, 12.4**

### Property 8: Last admin protection

*For any* club with exactly one ADMIN member, attempting to remove that admin (via admin removal, voluntary departure, or role demotion to MEMBER) SHALL fail with an error indicating at least one admin is required.

**Validates: Requirements 6.3, 7.3, 12.3**

### Property 9: Match data retention after membership deletion

*For any* member who is removed from a club or leaves voluntarily, all their match_players records for matches in that club SHALL remain intact and unchanged.

**Validates: Requirements 6.2, 7.2**

### Property 10: Club-scoped ELO isolation

*For any* match recorded and approved in Club A, only the memberships.elo_rating values for Club A participants SHALL change. The same users' elo_rating in any other club's membership SHALL remain unchanged.

**Validates: Requirements 8.2, 8.3**

### Property 11: Leaderboard scoping and ordering

*For any* club, the leaderboard SHALL contain only users with ACTIVE memberships in that club, sorted by their club-specific elo_rating in descending order, with sequential rank numbers starting from 1 with no gaps.

**Validates: Requirements 8.4, 11.1, 11.2, 11.3, 11.4**

### Property 12: Match recording validates club membership

*For any* match recording attempt where at least one participating player does not have an ACTIVE membership in the specified club, the system SHALL reject the match with an error.

**Validates: Requirements 9.2, 9.3**

### Property 13: Match ELO uses club-scoped ratings

*For any* match recorded in a club, the elo_before values stored in match_players SHALL equal the players' elo_rating from their membership in that specific club (not from profiles.elo_rating or other clubs).

**Validates: Requirements 9.4**

### Property 14: Data scoping by club_id

*For any* club, querying matches SHALL return only matches with that club_id. *For any* club, querying transactions SHALL return only transactions with that club_id. No cross-club data leakage SHALL occur.

**Validates: Requirements 9.5, 10.2**

### Property 15: Financial summary correctness within club scope

*For any* club with transactions, the financial summary's total_income SHALL equal the sum of amounts where type=INCOME and club_id matches, total_expense SHALL equal the sum where type=EXPENSE and club_id matches, and balance SHALL equal total_income - total_expense.

**Validates: Requirements 10.3**

### Property 16: Club discovery member count accuracy

*For any* club in the discovery list, the displayed member_count SHALL equal the count of memberships with status=ACTIVE in that club.

**Validates: Requirements 13.2**

### Property 17: Migration preserves existing data

*For any* existing user before migration, after migration they SHALL have an ACTIVE membership in the default club with role matching their original profiles.role and elo_rating matching their original profiles.elo_rating. *For any* existing match, club_id SHALL be set to the default club's ID. *For any* existing transaction, club_id SHALL be set to the default club's ID.

**Validates: Requirements 15.2, 15.3, 15.4, 15.5, 15.6**

### Property 18: Role change correctness

*For any* role change from MEMBER to ADMIN (by a club admin, when authorized), the membership role SHALL be updated to ADMIN. *For any* role change from ADMIN to MEMBER (when not the last admin), the membership role SHALL be updated to MEMBER.

**Validates: Requirements 12.1, 12.2**

## Error Handling

### Club Operation Errors

| Lỗi | Nguyên nhân | Xử lý Frontend | HTTP Status |
|---|---|---|---|
| Tên CLB trống hoặc quá dài | Validation thất bại | Hiển thị "Tên câu lạc bộ phải từ 1-100 ký tự" | 400 |
| CLB không tồn tại | ID không hợp lệ | Hiển thị "Không tìm thấy câu lạc bộ" | 404 |

### Membership Errors

| Lỗi | Nguyên nhân | Xử lý Frontend | HTTP Status |
|---|---|---|---|
| Đã là thành viên | Duplicate membership | Hiển thị "Bạn đã là thành viên hoặc đang chờ duyệt" | 409 |
| Không tìm thấy email | Invite non-existent user | Hiển thị "Không tìm thấy người dùng với email này" | 404 |
| Không có quyền | Non-admin attempts admin action | Hiển thị "Bạn không có quyền thực hiện thao tác này" | 403 |
| Admin cuối cùng | Remove/demote last admin | Hiển thị "Câu lạc bộ phải có ít nhất một quản trị viên" | 400 |
| Không phải thành viên | Action on non-member club | Hiển thị "Bạn không phải thành viên của câu lạc bộ này" | 403 |

### Match Recording Errors (Updated)

| Lỗi | Nguyên nhân | Xử lý Frontend | HTTP Status |
|---|---|---|---|
| Người chơi không phải thành viên | Player not ACTIVE in club | Hiển thị "Một hoặc nhiều người chơi không phải thành viên CLB" | 400 |
| Không phải thành viên CLB | Caller not in club | Hiển thị "Bạn không phải thành viên của câu lạc bộ này" | 403 |

### Error Handling Strategy

```typescript
// lib/error-handler.ts — additions for multi-club
export function handleClubError(error: PostgrestError): string {
  const msg = error.message ?? ''
  
  // Membership errors
  if (error.code === '23505' && msg.includes('memberships_club_id_user_id_key')) {
    return 'Bạn đã là thành viên hoặc đang chờ duyệt'
  }
  
  // Club name validation
  if (error.code === '23514' && msg.includes('club_name_length')) {
    return 'Tên câu lạc bộ phải từ 1-100 ký tự'
  }
  
  // Custom function errors
  if (msg.includes('Not a member of this club')) {
    return 'Bạn không phải thành viên của câu lạc bộ này'
  }
  if (msg.includes('not active members of this club')) {
    return 'Một hoặc nhiều người chơi không phải thành viên CLB'
  }
  if (msg.includes('Only club admins')) {
    return 'Bạn không có quyền thực hiện thao tác này'
  }
  if (msg.includes('at least one admin')) {
    return 'Câu lạc bộ phải có ít nhất một quản trị viên'
  }
  if (msg.includes('user not found')) {
    return 'Không tìm thấy người dùng với email này'
  }
  
  return 'Đã xảy ra lỗi. Vui lòng thử lại.'
}
```

## Testing Strategy

### Testing Approach

Dự án sử dụng **dual testing approach**:

1. **Property-based tests** (PBT): Kiểm tra các tính chất phổ quát với nhiều input ngẫu nhiên
2. **Unit tests**: Kiểm tra các ví dụ cụ thể, edge cases, và error conditions
3. **Integration tests**: Kiểm tra RLS policies và database functions với Supabase

### Property-Based Testing

**Library**: [fast-check](https://github.com/dubzzz/fast-check)

**Configuration**:
- Minimum **100 iterations** per property test
- Each test references its design document property
- Tag format: **Feature: multi-club-management, Property {number}: {property_text}**

**Testable Properties and Strategy**:

| Property | Test Target | Generator Strategy |
|---|---|---|
| P1: Membership creation paths | `createClub`, `requestJoin`, `inviteMember` | Generate random club names, user IDs; verify role/status per path |
| P2: Club name validation | `createClub` | Generate strings: empty, whitespace-only, >100 chars, valid 1-100 chars |
| P3: Club list filtering | `getUserMemberships` | Generate user with random mix of ACTIVE/PENDING/INVITED memberships |
| P4: Duplicate prevention | `requestJoin`, `inviteMember` | Generate user with existing membership, attempt duplicate |
| P5: ELO initialization | `approveRequest`, `acceptInvitation` | Generate PENDING/INVITED memberships, transition to ACTIVE |
| P6: Status transitions | `approveRequest`, `rejectRequest`, `acceptInvitation`, `declineInvitation` | Generate memberships in various states, apply transitions |
| P7: Authorization | All admin operations | Generate users with ADMIN in club A, MEMBER in club B; attempt admin ops in B |
| P8: Last admin protection | `removeMember`, `leaveClub`, `changeMemberRole` | Generate clubs with exactly 1 admin, attempt removal/demotion |
| P9: Match data retention | `removeMember`, `leaveClub` | Generate member with match history, remove, verify match_players intact |
| P10: ELO isolation | `approve_match` | Generate user in 2 clubs, record match in one, verify other unchanged |
| P11: Leaderboard scoping | `getLeaderboard` | Generate multiple clubs with overlapping members, verify scoping + ordering |
| P12: Match membership validation | `record_match` | Generate mix of members/non-members, attempt match recording |
| P13: Match ELO source | `record_match` | Generate user with different ELO in different clubs, verify correct source |
| P14: Data scoping | `getMatchHistory`, `getTransactions` | Generate data across clubs, query per club, verify no leakage |
| P15: Financial summary | `getFinancialSummary` | Generate random transactions across clubs, verify per-club sums |
| P16: Member count | `discoverClubs` | Generate clubs with mix of ACTIVE/PENDING/INVITED, verify count = ACTIVE only |
| P17: Migration | Migration script | Generate random existing users/matches/transactions, run migration, verify preservation |
| P18: Role change | `changeMemberRole` | Generate valid role changes, verify update |

### Unit Tests (Example-Based)

| Area | Test Cases |
|---|---|
| ClubContext | Active club persistence in localStorage, club switching, no-club prompt |
| ClubSelector | Renders club list, handles selection, shows active indicator |
| ClubDiscoveryPage | Renders clubs with member count, shows join/status button |
| MemberManagementPage | Lists members, pending requests, role badges |
| CreateClubModal | Form validation, submission, error display |
| Service functions | Specific examples for each CRUD operation |

### Integration Tests

| Area | Test Cases |
|---|---|
| RLS: Match isolation | Non-member cannot read club matches |
| RLS: Transaction isolation | Non-admin cannot read club transactions |
| RLS: Membership visibility | Users can only see memberships of their clubs |
| DB Function: record_match | Validates club membership, uses club ELO |
| DB Function: approve_match | Updates membership ELO, not profile ELO |
| Migration | Default club created, all data backfilled correctly |

### Test File Organization

```
src/__tests__/
├── properties/
│   ├── multi-club-membership.test.ts    # P1-P6, P8
│   ├── multi-club-authorization.test.ts # P7
│   ├── multi-club-elo.test.ts           # P5, P10, P13
│   ├── multi-club-scoping.test.ts       # P3, P11, P14, P15, P16
│   └── multi-club-migration.test.ts     # P17
├── unit/
│   ├── ClubContext.test.tsx
│   ├── ClubSelector.test.tsx
│   ├── clubs-service.test.ts
│   └── memberships-service.test.ts
└── integration/
    ├── club-rls.test.ts
    └── club-functions.test.ts
```
