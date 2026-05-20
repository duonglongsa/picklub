# Implementation Plan: Multi-Club Management

## Overview

This plan implements multi-club support for the KTUD Pickleball app. The approach is incremental: database migration first, then services, context, and finally UI components. Each step builds on the previous, ensuring no orphaned code. ELO becomes club-scoped (stored in `memberships`), all data queries gain a `clubId` parameter, and a new `ClubContext` drives the frontend.

## Tasks

- [x] 1. Database migration and type updates
  - [x] 1.1 Create migration `018_multi_club.sql`
    - Create `membership_status` and `membership_role` enums
    - Create `clubs` table with name constraint (1-100 chars)
    - Create `memberships` table with unique(club_id, user_id), indexes, and ELO constraint
    - Insert a default club using existing app name, set `created_by` to first ADMIN user
    - Create ACTIVE memberships for all existing profiles (preserving role and elo_rating)
    - Add `club_id` column to `matches`, `transactions`, `monthly_dues`
    - Backfill `club_id` with default club ID for all existing rows
    - Set `club_id` to NOT NULL after backfill
    - Create indexes on new `club_id` columns
    - Drop old RLS policies on matches, transactions, match_players, profiles (update-related only)
    - Create new club-scoped RLS policies for clubs, memberships, matches, transactions, monthly_dues
    - Create or replace `record_match` function (v3) with `p_club_id` parameter, club membership validation, and club ELO usage
    - Create or replace `approve_match` function (v2) that updates `memberships.elo_rating` instead of `profiles.elo_rating`
    - Update `get_financial_summary` to accept `p_club_id` parameter
    - _Requirements: 14.5, 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.7_

  - [x] 1.2 Update `src/lib/database.types.ts` with new types
    - Add `MembershipStatus`, `MembershipRole` types
    - Add `Club` and `Membership` interfaces
    - Add `clubs` and `memberships` table definitions to `Database` interface
    - Update `matches`, `transactions`, `monthly_dues` Row/Insert/Update types to include `club_id`
    - Update `record_match` function args to include `p_club_id`
    - Update `get_financial_summary` function args to include `p_club_id`
    - _Requirements: 1.1, 1.3, 8.1_

- [x] 2. New services: clubs and memberships
  - [x] 2.1 Create `src/services/clubs.ts`
    - Implement `createClub(params)` — inserts club, creates ADMIN membership for creator, returns Club
    - Implement `discoverClubs()` — fetches all clubs with ACTIVE member count
    - Implement `getClubDetails(clubId)` — fetches single club with member count
    - _Requirements: 1.1, 1.2, 1.3, 13.1, 13.2_

  - [x] 2.2 Create `src/services/memberships.ts`
    - Implement `getUserMemberships(userId)` — fetches clubs with ACTIVE memberships for ClubContext
    - Implement `requestJoin(clubId)` — creates PENDING membership
    - Implement `acceptInvitation(membershipId)` — updates INVITED → ACTIVE
    - Implement `declineInvitation(membershipId)` — deletes INVITED membership
    - Implement `leaveClub(clubId)` — deletes own membership (with last-admin check via DB constraint or pre-check)
    - Implement `getClubMembers(clubId)` — fetches all members with profile info (admin)
    - Implement `getPendingRequests(clubId)` — fetches PENDING memberships (admin)
    - Implement `approveRequest(membershipId)` — updates PENDING → ACTIVE
    - Implement `rejectRequest(membershipId)` — deletes PENDING membership
    - Implement `inviteMember(clubId, email)` — creates INVITED membership by looking up user email
    - Implement `removeMember(membershipId)` — deletes membership (admin, with last-admin check)
    - Implement `changeMemberRole(membershipId, newRole)` — updates role (admin, with last-admin check)
    - _Requirements: 2.1, 3.1, 3.2, 4.1, 4.2, 4.3, 4.4, 4.5, 5.1, 5.2, 5.3, 5.5, 5.6, 5.7, 5.8, 6.1, 6.2, 6.3, 6.4, 7.1, 7.2, 7.3, 12.1, 12.2, 12.3, 12.4_

- [x] 3. Update existing services with clubId parameter
  - [x] 3.1 Update `src/services/leaderboard.ts`
    - Update `getLeaderboard(clubId)` — query memberships table for ACTIVE members in club, sort by `memberships.elo_rating` DESC
    - Update `getUserProfile(userId, clubId)` — use club-scoped ELO from memberships
    - Update `getMembers(clubId)` — return members of specific club
    - Update `getEloHistory(clubId, limit)` — filter match_players by matches with matching club_id
    - _Requirements: 8.4, 11.1, 11.2, 11.3, 11.4_

  - [x] 3.2 Update `src/services/matches.ts`
    - Update `recordMatch(params)` — add `clubId` to RPC call as `p_club_id`
    - Update `getMatchHistory(userId, clubId, filters)` — filter by club_id
    - Update `getPendingMatches(clubId)` — filter by club_id
    - Update `getRecentClubMatches(clubId, limit)` — filter by club_id
    - Update `getAllClubMatches(clubId, filters)` — filter by club_id
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5_

  - [x] 3.3 Update `src/services/finance.ts`
    - Update `createTransaction(params)` — include `club_id` in insert
    - Update `getTransactions(clubId, filters)` — filter by club_id
    - Update `getFinancialSummary(clubId, fromDate, toDate)` — pass `p_club_id` to RPC
    - Update `getMonthlyDues(clubId, month)` — filter by club_id
    - Update `updateMonthlyDueStatus` — include club_id context
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5_

- [x] 4. Checkpoint - Ensure services compile and existing tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Create ClubContext
  - [x] 5.1 Create `src/contexts/ClubContext.tsx`
    - Define `ClubContextType` interface (clubs, activeClub, loading, setActiveClub, refreshClubs, isAdmin)
    - Implement `ClubProvider` component that fetches user memberships on auth state change
    - Persist active club ID in localStorage, restore on mount
    - Handle no-clubs state (set activeClub to null)
    - Handle first-login state (set first club as active if no saved preference)
    - Expose `useClub()` hook
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_

  - [x] 5.2 Integrate ClubContext into app shell
    - Wrap protected routes with `ClubProvider` inside `AuthProvider` (in App.tsx or ProtectedRoute)
    - Ensure ClubContext is available to all protected pages
    - _Requirements: 2.1_

- [x] 6. Update error handler
  - [x] 6.1 Update `src/lib/error-handler.ts`
    - Add `handleClubError` function with mappings for membership duplicate, club name validation, not-a-member, non-active-members, admin-only, last-admin, user-not-found errors
    - _Requirements: 1.4, 3.2, 4.5, 5.2, 5.3, 5.8, 6.3, 6.4, 7.3, 12.3, 12.4_

- [x] 7. New UI components
  - [x] 7.1 Create `src/components/ClubSelector.tsx`
    - Dropdown component showing active club name with list of user's clubs
    - On selection, call `setActiveClub(clubId)` from ClubContext
    - Show club name and optional member count
    - _Requirements: 2.2, 2.3_

  - [x] 7.2 Create `src/components/NoClubPrompt.tsx`
    - Display when user has no ACTIVE memberships
    - Show buttons to create a club or browse clubs
    - Navigate to `/clubs/create` or `/clubs`
    - _Requirements: 2.6_

  - [x] 7.3 Create `src/components/CreateClubModal.tsx`
    - Form with club name input (1-100 chars validation)
    - Submit calls `createClub` service
    - On success, refresh clubs in context and set new club as active
    - Display error messages from `handleClubError`
    - _Requirements: 1.1, 1.2, 1.4, 1.5_

  - [x] 7.4 Create `src/components/InviteMemberModal.tsx`
    - Form with email input
    - Submit calls `inviteMember` service
    - Display success confirmation or error (user not found, already member)
    - _Requirements: 5.1, 5.2, 5.3_

  - [x] 7.5 Create `src/pages/ClubDiscoveryPage.tsx`
    - Fetch and display all clubs via `discoverClubs()`
    - Show club name, member count for each
    - Show "Tham gia" (Join) button or current membership status
    - On join click, call `requestJoin` and show confirmation
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5_

  - [x] 7.6 Create `src/pages/MemberManagementPage.tsx`
    - Fetch club members via `getClubMembers(clubId)`
    - Display member list with role badges and ELO
    - Show pending requests section via `getPendingRequests(clubId)`
    - Approve/reject buttons for pending requests
    - Invite button opens InviteMemberModal
    - Remove member and change role actions
    - Admin-only access (redirect non-admins)
    - _Requirements: 4.1, 4.2, 4.4, 5.1, 6.1, 12.1, 12.2_

- [x] 8. Update existing components for club context
  - [x] 8.1 Update `src/components/Sidebar.tsx`
    - Add ClubSelector component above navigation items
    - Show active club name in brand area or below brand
    - Add "Thành viên" (Members) nav item for admins linking to `/members`
    - Add "Khám phá CLB" (Discover Clubs) nav item linking to `/clubs`
    - _Requirements: 2.2, 2.5_

  - [x] 8.2 Update `src/components/Topbar.tsx`
    - Show active club name
    - Add club switcher for mobile view
    - _Requirements: 2.5_

  - [x] 8.3 Update `src/components/AdminRoute.tsx`
    - Check `isAdmin` from ClubContext instead of `profile.role`
    - Admin status is now per-club, not global
    - _Requirements: 10.5, 14.3_

  - [x] 8.4 Update `src/App.tsx` routes
    - Add route `/clubs` → ClubDiscoveryPage
    - Add route `/clubs/create` → CreateClubModal or dedicated page
    - Add route `/members` → MemberManagementPage (admin only)
    - _Requirements: 13.1_

- [x] 9. Update pages to use ClubContext
  - [x] 9.1 Update `src/pages/LeaderboardPage.tsx`
    - Get `activeClub` from `useClub()` hook
    - Pass `clubId` to `getLeaderboard(clubId)`
    - Pass `clubId` to `getEloHistory(clubId)`
    - Show NoClubPrompt if no active club
    - _Requirements: 11.1, 11.4_

  - [x] 9.2 Update `src/pages/DashboardPage.tsx`
    - Get `activeClub` from `useClub()` hook
    - Pass `clubId` to `getRecentClubMatches(clubId, limit)`
    - Use club-scoped ELO from membership for display
    - Show NoClubPrompt if no active club
    - _Requirements: 8.4, 8.5_

  - [x] 9.3 Update `src/pages/RecordMatchPage.tsx`
    - Get `activeClub` from `useClub()` hook
    - Pass `clubId` to `recordMatch` params
    - Fetch player list from club members only
    - Show NoClubPrompt if no active club
    - _Requirements: 9.1, 9.2_

  - [x] 9.4 Update `src/pages/HistoryPage.tsx`
    - Get `activeClub` from `useClub()` hook
    - Pass `clubId` to `getMatchHistory(userId, clubId, filters)`
    - Show NoClubPrompt if no active club
    - _Requirements: 9.5_

  - [x] 9.5 Update `src/pages/FinancePage.tsx`
    - Get `activeClub` from `useClub()` hook
    - Pass `clubId` to `getTransactions`, `getFinancialSummary`, `createTransaction`
    - Show NoClubPrompt if no active club
    - _Requirements: 10.1, 10.2, 10.3_

  - [x] 9.6 Update `src/pages/MatchApprovalPage.tsx`
    - Get `activeClub` from `useClub()` hook
    - Pass `clubId` to `getPendingMatches(clubId)`
    - _Requirements: 9.1_

  - [x] 9.7 Update `src/pages/ProfilePage.tsx`
    - Display club-scoped ELO from active club membership
    - Pass `clubId` to `getUserProfile(userId, clubId)`
    - _Requirements: 8.5_

  - [x] 9.8 Update `src/pages/ReportPage.tsx`
    - Get `activeClub` from `useClub()` hook
    - Pass `clubId` to financial queries
    - _Requirements: 10.2, 10.3_

- [ ] 10. Checkpoint - Ensure all components render and tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ]* 11. Property-based tests for membership operations
  - [ ]* 11.1 Write property test for membership creation paths
    - **Property 1: Membership creation sets correct role and status per path**
    - **Validates: Requirements 1.2, 3.1, 5.1**

  - [ ]* 11.2 Write property test for club name validation
    - **Property 2: Club name validation rejects invalid inputs**
    - **Validates: Requirements 1.4**

  - [ ]* 11.3 Write property test for club list filtering
    - **Property 3: Club list returns only ACTIVE memberships**
    - **Validates: Requirements 2.1**

  - [ ]* 11.4 Write property test for duplicate membership prevention
    - **Property 4: Duplicate membership prevention**
    - **Validates: Requirements 3.2, 5.2**

  - [ ]* 11.5 Write property test for ELO initialization
    - **Property 5: ELO initialization on ACTIVE transition**
    - **Validates: Requirements 4.3, 5.6, 8.1**

  - [ ]* 11.6 Write property test for status transitions
    - **Property 6: Membership status transitions are correct**
    - **Validates: Requirements 4.2, 4.4, 5.5, 5.7**

  - [ ]* 11.7 Write property test for club-scoped authorization
    - **Property 7: Club-scoped authorization enforcement**
    - **Validates: Requirements 4.5, 5.8, 6.4, 10.4, 10.5, 12.4**

  - [ ]* 11.8 Write property test for last admin protection
    - **Property 8: Last admin protection**
    - **Validates: Requirements 6.3, 7.3, 12.3**

- [ ]* 12. Property-based tests for data scoping and ELO
  - [ ]* 12.1 Write property test for match data retention
    - **Property 9: Match data retention after membership deletion**
    - **Validates: Requirements 6.2, 7.2**

  - [ ]* 12.2 Write property test for club-scoped ELO isolation
    - **Property 10: Club-scoped ELO isolation**
    - **Validates: Requirements 8.2, 8.3**

  - [ ]* 12.3 Write property test for leaderboard scoping
    - **Property 11: Leaderboard scoping and ordering**
    - **Validates: Requirements 8.4, 11.1, 11.2, 11.3, 11.4**

  - [ ]* 12.4 Write property test for match membership validation
    - **Property 12: Match recording validates club membership**
    - **Validates: Requirements 9.2, 9.3**

  - [ ]* 12.5 Write property test for match ELO source
    - **Property 13: Match ELO uses club-scoped ratings**
    - **Validates: Requirements 9.4**

  - [ ]* 12.6 Write property test for data scoping by club_id
    - **Property 14: Data scoping by club_id**
    - **Validates: Requirements 9.5, 10.2**

  - [ ]* 12.7 Write property test for financial summary correctness
    - **Property 15: Financial summary correctness within club scope**
    - **Validates: Requirements 10.3**

  - [ ]* 12.8 Write property test for club discovery member count
    - **Property 16: Club discovery member count accuracy**
    - **Validates: Requirements 13.2**

  - [ ]* 12.9 Write property test for migration data preservation
    - **Property 17: Migration preserves existing data**
    - **Validates: Requirements 15.2, 15.3, 15.4, 15.5, 15.6**

  - [ ]* 12.10 Write property test for role change correctness
    - **Property 18: Role change correctness**
    - **Validates: Requirements 12.1, 12.2**

- [ ]* 13. Unit tests for new components and services
  - [ ]* 13.1 Write unit tests for ClubContext
    - Test active club persistence in localStorage
    - Test club switching triggers re-render
    - Test no-club state shows prompt
    - _Requirements: 2.1, 2.3, 2.6_

  - [ ]* 13.2 Write unit tests for ClubSelector component
    - Test renders club list correctly
    - Test handles selection and calls setActiveClub
    - Test shows active indicator on current club
    - _Requirements: 2.2, 2.3_

  - [ ]* 13.3 Write unit tests for clubs service
    - Test createClub returns club with correct structure
    - Test discoverClubs returns clubs with member counts
    - Test error handling for invalid club names
    - _Requirements: 1.1, 1.4, 13.1_

  - [ ]* 13.4 Write unit tests for memberships service
    - Test requestJoin creates PENDING membership
    - Test approveRequest transitions to ACTIVE
    - Test inviteMember creates INVITED membership
    - Test error cases (duplicate, not found, unauthorized)
    - _Requirements: 3.1, 4.2, 5.1_

- [ ] 14. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document
- Unit tests validate specific examples and edge cases
- The migration (task 1.1) is the most critical step — it must be backward-compatible and preserve all existing data
- All existing services gain a `clubId` parameter but RLS also enforces scoping at the DB level as a safety net
- The `profiles.elo_rating` column is kept for backward compatibility but `memberships.elo_rating` is the source of truth going forward
