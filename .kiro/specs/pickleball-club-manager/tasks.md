# Implementation Plan: Pickleball Club Manager

## Overview

Triển khai ứng dụng web Pickleball Club Manager sử dụng React + TypeScript cho frontend và Supabase (Auth, PostgreSQL, RLS, Database Functions) cho backend. Các task được sắp xếp theo thứ tự: project setup → database → auth → shared UI → từng feature page → tests.

## Tasks

- [x] 1. Project setup và cấu hình cơ bản
  - [x] 1.1 Khởi tạo React + Vite + TypeScript project
    - Chạy `npm create vite@latest` với template `react-ts`
    - Cài đặt dependencies: `@supabase/supabase-js`, `react-router-dom`
    - Cài đặt dev dependencies: `vitest`, `fast-check`
    - Cấu hình `vite.config.ts` và `tsconfig.json`
    - _Requirements: 12.1_

  - [x] 1.2 Cấu hình Supabase client và environment
    - Tạo file `.env` với `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY`
    - Tạo `src/lib/supabase.ts` khởi tạo Supabase client với generic `Database` type
    - Tạo `src/lib/database.types.ts` định nghĩa TypeScript types cho toàn bộ database schema (profiles, matches, match_players, transactions, enums)
    - _Requirements: 1.1, 2.1_

  - [x] 1.3 Cấu hình Vitest và testing framework
    - Cấu hình `vitest.config.ts` với environment `jsdom`
    - Tạo `src/__tests__/` directory structure: `properties/`, `unit/`, `integration/`
    - Tạo test setup file nếu cần
    - _Requirements: N/A (infrastructure)_

  - [x] 1.4 Copy styles.css từ mockup và thiết lập CSS foundation
    - Copy `mockups/styles.css` vào `src/styles.css`
    - Import trong `src/main.tsx`
    - Đảm bảo CSS variables (--court-*, --ball-*, --win, --loss, --primary, etc.) hoạt động
    - _Requirements: 12.1, 12.2, 12.3_

- [x] 2. Supabase database setup
  - [x] 2.1 Tạo SQL migration cho enums và tables
    - Tạo file `supabase/migrations/001_initial_schema.sql`
    - Định nghĩa custom enums: `app_role`, `match_mode`, `team_enum`, `tx_type`
    - Tạo bảng `profiles` với PK references `auth.users(id)`, fields: full_name, email, role (DEFAULT 'MEMBER'), elo_rating (DEFAULT 1200), created_at, updated_at, constraint `elo_rating >= 0`
    - Tạo bảng `matches` với fields: id, played_at, mode, created_at
    - Tạo bảng `match_players` với fields: id, match_id (FK), user_id (FK), team, is_winner, elo_before, elo_after, elo_change, UNIQUE(match_id, user_id)
    - Tạo bảng `transactions` với fields: id, description, amount (BIGINT, > 0), type, category, transaction_date, created_by (FK), created_at
    - Tạo indexes: idx_match_players_user_id, idx_match_players_match_id, idx_matches_played_at, idx_transactions_date, idx_transactions_type, idx_profiles_elo
    - _Requirements: 1.4, 1.5, 4.7, 4.8, 5.10, 5.11, 8.5, 8.6, 13.1, 13.2, 13.3, 13.4, 14.1_

  - [x] 2.2 Tạo trigger `handle_new_user` cho auto-create profile
    - Tạo function `public.handle_new_user()` SECURITY DEFINER
    - Function insert vào `profiles` với id, full_name (từ raw_user_meta_data), email, role='MEMBER', elo_rating=1200
    - Tạo trigger `on_auth_user_created` AFTER INSERT ON `auth.users`
    - _Requirements: 1.4, 14.1, 14.2_

  - [x] 2.3 Tạo RLS policies cho tất cả tables
    - Enable RLS trên profiles, matches, match_players, transactions
    - Profiles: authenticated SELECT all, UPDATE own only
    - Matches: authenticated SELECT all, no direct INSERT (qua database function)
    - Match_players: authenticated SELECT all, no direct INSERT
    - Transactions: admin-only SELECT, INSERT (with created_by = auth.uid()), UPDATE, DELETE
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 8.1, 8.2, 9.1, 9.2, 10.1, 10.2_

  - [x] 2.4 Tạo database function `calculate_elo`
    - Tạo function `public.calculate_elo(rating_a, rating_b, a_wins, k_factor DEFAULT 32)` IMMUTABLE
    - Implement công thức: E = 1 / (1 + 10^((R_opponent - R_own) / 400))
    - Tính new ratings: Rn = Ro + K * (S - E)
    - Return TABLE(new_rating_a, new_rating_b, change_a, change_b)
    - _Requirements: 4.3, 4.4, 4.5, 5.5, 5.6, 5.7_

  - [x] 2.5 Tạo database function `record_match`
    - Tạo function `public.record_match(p_mode, p_team_a_ids, p_team_b_ids, p_winner_team, p_played_at)` SECURITY DEFINER
    - Validate: caller authenticated, correct player count per mode, all IDs distinct, all players exist
    - Tính team average ELOs cho doubles
    - Gọi `calculate_elo` với team averages
    - Tạo match record, match_players records, update profiles.elo_rating
    - Return JSON với match_id và elo_changes array
    - _Requirements: 4.1, 4.2, 4.5, 4.6, 4.7, 4.8, 5.1, 5.2, 5.3, 5.4, 5.5, 5.8, 5.9, 5.10, 5.11, 15.1, 15.2, 15.3, 15.4, 15.5, 15.6_

  - [x] 2.6 Tạo database function `get_financial_summary`
    - Tạo function `public.get_financial_summary(p_from_date, p_to_date)` STABLE SECURITY INVOKER
    - Tính total_income, total_expense, balance, transaction_count
    - Hỗ trợ filter theo date range (optional)
    - _Requirements: 9.3, 9.4, 9.5, 9.6, 9.7_

- [x] 3. Checkpoint — Verify database setup
  - Ensure all SQL migrations run successfully, ask the user if questions arise.

- [x] 4. Authentication implementation
  - [x] 4.1 Tạo Auth context và provider
    - Tạo `src/contexts/AuthContext.tsx` với React Context
    - Quản lý auth state: user, session, loading, profile (including role)
    - Implement `onAuthStateChange` listener để sync session
    - Fetch profile data (role, elo_rating) sau khi auth thành công
    - Export hook `useAuth()` trả về user, profile, signIn, signUp, signOut, loading
    - _Requirements: 2.5, 2.6, 11.1_

  - [x] 4.2 Tạo Auth service layer
    - Tạo `src/services/auth.ts`
    - Implement `signUp(email, password, fullName)`: gọi `supabase.auth.signUp` với `raw_user_meta_data: { full_name }`
    - Implement `signIn(email, password)`: gọi `supabase.auth.signInWithPassword`
    - Implement `signOut()`: gọi `supabase.auth.signOut`
    - _Requirements: 1.1, 1.2, 1.3, 1.6, 2.1, 2.2, 2.3, 2.4, 3.1, 3.2, 3.3, 3.4, 3.5_

  - [x] 4.3 Tạo LoginPage và RegisterPage components
    - Tạo `src/pages/LoginPage.tsx` dựa trên mockup `LoginPage` trong `pages-member.jsx`
    - Implement form đăng nhập: email, password, remember me, submit
    - Implement form đăng ký: full name, email, password, submit
    - Toggle giữa login/register mode
    - Hiển thị error messages từ Supabase Auth
    - Tạo layout 2 cột: auth-art (branding) + auth-form
    - _Requirements: 1.1, 1.2, 1.6, 2.1, 2.2, 2.4, 2.5, 2.6_

  - [x] 4.4 Tạo ProtectedRoute và AdminRoute components
    - Tạo `src/components/ProtectedRoute.tsx`: redirect về login nếu chưa authenticated
    - Tạo `src/components/AdminRoute.tsx`: kiểm tra profile.role === 'ADMIN', hiển thị unauthorized nếu không phải admin
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5_

- [x] 5. App shell và shared components
  - [x] 5.1 Tạo utility functions
    - Tạo `src/utils/tiers.ts`: TIERS object, `getTierForElo(elo)` function
    - Tạo `src/utils/formatters.ts`: `fmtVND(n)`, `fmtVNDShort(n)`, `fmtDate(iso)`, `fmtDateShort(iso)`
    - Tạo `src/lib/error-handler.ts`: `handleSupabaseError(error)` mapping Supabase errors sang Vietnamese messages
    - _Requirements: 6.4, 9.7_

  - [x] 5.2 Tạo shared UI components
    - Tạo `src/components/PageHeader.tsx`: title, sub, actions props
    - Tạo `src/components/StatTile.tsx`: label, value, trend, accent variant
    - Tạo `src/components/Sparkline.tsx`: SVG sparkline chart component
    - Tạo `src/components/ScoreSets.tsx`: hiển thị tỉ số các set
    - Tạo `src/components/PlayerChip.tsx`: avatar + name chip
    - Tạo `src/components/TierBadge.tsx`: tier badge với dot và label
    - Tạo `src/components/Icon.tsx`: icon component (sử dụng SVG icons)
    - Tất cả dựa trên mockup `shell.jsx`
    - _Requirements: 12.1, 12.4, 12.5_

  - [x] 5.3 Tạo App shell layout (Sidebar, Topbar, BottomNav)
    - Tạo `src/components/Sidebar.tsx`: navigation cho member + admin sections, user card ở bottom
    - Tạo `src/components/Topbar.tsx`: brand mark, page title, theme toggle, notifications
    - Tạo `src/components/BottomNav.tsx`: mobile bottom navigation (5 items)
    - Admin nav items chỉ hiển thị khi user.role === 'ADMIN'
    - Dựa trên mockup `shell.jsx` (NAV_MEMBER, NAV_ADMIN)
    - _Requirements: 11.3, 12.1, 12.2, 12.3, 12.4_

  - [x] 5.4 Tạo App.tsx với React Router
    - Setup `BrowserRouter` với routes: `/login`, `/`, `/leaderboard`, `/record`, `/history`, `/profile`, `/finance`, `/report`
    - Wrap routes trong `AuthProvider`
    - Member routes trong `ProtectedRoute`
    - Admin routes (`/finance`, `/report`) trong `AdminRoute`
    - Layout component với Sidebar (desktop) + Topbar + BottomNav (mobile)
    - _Requirements: 11.4, 11.5, 12.1, 12.2, 12.3_

- [x] 6. Checkpoint — Verify auth flow and app shell
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Leaderboard feature
  - [x] 7.1 Tạo Leaderboard service
    - Tạo `src/services/leaderboard.ts`
    - Implement `getLeaderboard()`: query profiles ordered by elo_rating DESC, tính rank, win stats từ match_players
    - Implement `getUserProfile(userId)`: query profile + match stats (total, wins, win_rate, recent matches)
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6_

  - [x] 7.2 Tạo LeaderboardPage component
    - Tạo `src/pages/LeaderboardPage.tsx` dựa trên mockup `Leaderboard` trong `pages-member.jsx`
    - Top 3 podium cards với rank, avatar, name, tier badge, ELO, W/L stats
    - Full table: rank, member (avatar + name + join date), tier, ELO, W/L, Win%, streak, sparkline
    - Search input để filter theo tên
    - Segment control Đơn/Đôi
    - Highlight current user row
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

  - [ ]* 7.3 Write property test cho Leaderboard ordering (Property 5)
    - **Property 5: Leaderboard is correctly ordered and complete**
    - Generate random arrays of user profiles với ELO ratings
    - Verify: sorted descending by ELO, sequential ranks from 1, no gaps, all users included
    - **Validates: Requirements 6.2, 6.3, 6.5**

- [x] 8. Match recording feature
  - [x] 8.1 Tạo Match service
    - Tạo `src/services/matches.ts`
    - Implement `recordMatch(params)`: gọi `supabase.rpc('record_match', {...})`
    - Implement `getMatchHistory(userId, filters)`: query matches + match_players với joins, support filter by type/date
    - Implement `getRecentClubMatches(limit)`: query recent matches cho dashboard
    - _Requirements: 4.1, 4.6, 4.7, 5.1, 5.9, 5.10, 13.5_

  - [x] 8.2 Tạo RecordMatchPage component
    - Tạo `src/pages/RecordMatchPage.tsx` dựa trên mockup `RecordPage` trong `pages-member2.jsx`
    - Segment control: Đơn (1v1) / Đôi (2v2)
    - Team selection: "Đội của bạn" (current user + optional partner) VS "Đối thủ" (1 or 2 players)
    - Player dropdowns populated từ profiles
    - Score input: 3 sets (set 3 optional), mỗi set 2 input fields
    - Court selection và date picker
    - Preview result: W/L indicator, score sets, estimated ELO change
    - Submit button gọi `recordMatch`, hiển thị success/error
    - Validate: all players distinct, correct count per mode
    - _Requirements: 4.1, 4.7, 4.8, 5.1, 5.10, 5.11, 15.1, 15.2, 15.3, 15.4, 15.5, 15.6_

  - [ ]* 8.3 Write property tests cho ELO calculation (Properties 2, 3)
    - **Property 2: ELO expected score symmetry**
    - Generate random rating pairs (Ra, Rb) as non-negative integers
    - Verify: E(a) + E(b) ≈ 1.0 (within floating-point tolerance), 0 < E(a) < 1, 0 < E(b) < 1
    - **Validates: Requirements 4.3, 5.5**
    - **Property 3: ELO zero-sum — total rating change is zero**
    - Generate random ratings + winner boolean
    - Verify: change_a + change_b ≈ 0 (within rounding tolerance ±1)
    - **Validates: Requirements 4.5, 5.7**

  - [ ]* 8.4 Write property test cho Doubles equal change (Property 4)
    - **Property 4: Doubles teammates receive identical ELO change**
    - Generate random doubles match scenarios (4 player ELOs + winner team)
    - Verify: both players on winning team get same change, both on losing team get same change
    - **Validates: Requirements 5.8**

  - [ ]* 8.5 Write property test cho Match validation (Property 9)
    - **Property 9: Match input validation rejects invalid submissions**
    - Generate: duplicate player IDs → verify rejection
    - Generate: singles with != 2 players → verify rejection
    - Generate: doubles with != 4 players → verify rejection
    - **Validates: Requirements 15.2, 15.3, 15.4**

- [x] 9. Checkpoint — Verify leaderboard and match recording
  - Ensure all tests pass, ask the user if questions arise.

- [x] 10. Dashboard, Match history, và Profile pages
  - [x] 10.1 Tạo Dashboard page
    - Tạo `src/pages/DashboardPage.tsx` dựa trên mockup `Dashboard` trong `pages-member.jsx`
    - Stat tiles: ELO hiện tại (accent), Hạng CLB, Tỷ lệ thắng, Streak
    - ELO sparkline chart (14 trận gần nhất) với stats: cao nhất, thấp nhất, thay đổi
    - Notifications panel
    - Recent matches list (3 trận gần nhất)
    - Top CLB sidebar (top 5 players)
    - Quick action button "Ghi kết quả"
    - _Requirements: 7.1, 7.6, 7.7, 6.4_

  - [x] 10.2 Tạo HistoryPage component
    - Tạo `src/pages/HistoryPage.tsx` dựa trên mockup `HistoryPage` trong `pages-member2.jsx`
    - Summary stats: tổng trận, thắng, thua, tỷ lệ
    - Filter controls: Tất cả/Thắng/Thua/Đơn/Đôi segment + search by opponent + date filter
    - Match table: ngày, loại, đồng đội, đối thủ (PlayerChip), tỉ số (ScoreSets), sân, ELO change, kết quả
    - _Requirements: 7.7, 13.5, 13.6_

  - [x] 10.3 Tạo ProfilePage component
    - Tạo `src/pages/ProfilePage.tsx` dựa trên mockup `ProfilePage` trong `pages-member2.jsx`
    - Hero section: cover gradient, avatar, name, tier badge, rank, join date
    - Stats: ELO, Win%, Trận
    - Tier progress bar (Bronze → Diamond) với current position marker
    - ELO sparkline chart
    - Detailed stats: trận thắng, thua, streak, ELO cao nhất, sân hay chơi, loại trận yêu thích
    - Golden partners (đồng đội vàng) và Nemeses (khắc tinh) sections
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7_

  - [ ]* 10.4 Write property test cho Profile statistics (Property 6)
    - **Property 6: Profile statistics are consistent with match records**
    - Generate random sets of match_players records for a user
    - Verify: total = count of records, wins = count where is_winner=true, win_rate = (wins/total)*100
    - **Validates: Requirements 7.3, 7.4, 7.5**

- [x] 11. Finance management (Admin)
  - [x] 11.1 Tạo Finance service
    - Tạo `src/services/finance.ts`
    - Implement `createTransaction(params)`: insert vào transactions table
    - Implement `getTransactions(filters)`: query transactions với filter by type, date range, ordered by transaction_date DESC
    - Implement `getFinancialSummary(fromDate?, toDate?)`: gọi `supabase.rpc('get_financial_summary', {...})`
    - _Requirements: 8.3, 8.4, 8.5, 8.6, 8.7, 9.3, 9.7, 9.8, 10.3, 10.4, 10.5, 10.6_

  - [x] 11.2 Tạo FinancePage component (Admin dashboard)
    - Tạo `src/pages/FinancePage.tsx` dựa trên mockup `FinancePage` trong `pages-admin.jsx`
    - Big stat tiles: Số dư hiện tại (accent), Tổng thu (green), Tổng chi (red)
    - Bar chart: Thu-Chi 6 tháng gần nhất
    - Donut chart: Phân bổ chi tiêu theo category
    - Recent transactions table (6 rows): ngày, nội dung, phân loại (chip), số tiền (colored), action buttons
    - Action buttons: "Xuất Excel", "Thêm giao dịch"
    - _Requirements: 9.1, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8_

  - [x] 11.3 Tạo AddTransactionModal component
    - Tạo `src/components/AddTransactionModal.tsx` dựa trên mockup `AddTxModal` trong `pages-admin.jsx`
    - Modal overlay với form: loại giao dịch (Thu/Chi toggle), số tiền (VNĐ formatted input), phân loại (category chips), nội dung, ngày giao dịch
    - Categories filtered by transaction type
    - Validate: amount > 0, required fields
    - Submit gọi `createTransaction`, close modal on success
    - _Requirements: 8.1, 8.3, 8.4, 8.5, 8.6, 8.7_

  - [x] 11.4 Tạo ReportPage component
    - Tạo `src/pages/ReportPage.tsx` dựa trên mockup `ReportPage` trong `pages-admin.jsx`
    - Filter bar: thời gian (Tuần/Tháng/Quý/Năm/Tùy chọn), loại (Tất cả/Thu/Chi), danh mục
    - Summary cards: Tổng thu, Tổng chi, Ròng, Số giao dịch
    - Full transaction table: checkbox, mã GD, ngày, nội dung, phân loại, loại, số tiền, người tạo, actions (view/edit/delete)
    - Pagination controls
    - Export buttons: Excel, CSV
    - _Requirements: 10.1, 10.3, 10.4, 10.5, 10.6_

  - [ ]* 11.5 Write property test cho Financial summary (Property 7)
    - **Property 7: Financial summary is consistent with transaction records**
    - Generate random arrays of transactions with type INCOME/EXPENSE and positive amounts
    - Verify: total_income = sum of INCOME amounts, total_expense = sum of EXPENSE amounts, balance = income - expense
    - **Validates: Requirements 9.4, 9.5, 9.6**

  - [ ]* 11.6 Write property test cho Transaction filtering (Property 8)
    - **Property 8: Transaction filtering preserves correctness**
    - Generate random transactions + type filter → verify all returned have correct type
    - Generate random transactions + date range → verify all returned within range
    - **Validates: Requirements 10.5, 10.6**

- [x] 12. Checkpoint — Verify all features and admin pages
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 13. Unit tests và remaining property tests
  - [ ]* 13.1 Write unit tests cho utility functions
    - Test `getTierForElo`: boundary values (0, 1199, 1200, 1399, 1400, 1599, 1600, 1799, 1800, 2500)
    - Test `fmtVND`: various amounts, zero, large numbers
    - Test `fmtVNDShort`: millions (tr), thousands (k), small numbers
    - Test `fmtDate` và `fmtDateShort`: valid ISO dates
    - _Requirements: 6.4, 9.7_

  - [ ]* 13.2 Write unit tests cho error handler
    - Test `handleSupabaseError`: duplicate email, invalid credentials, RLS violation, match validation errors, constraint violations, unknown errors
    - _Requirements: 1.2, 2.2, 2.4, 15.5_

  - [ ]* 13.3 Write property test cho Registration invariant (Property 1)
    - **Property 1: Registration invariant — new users always get MEMBER role and ELO 1200**
    - Generate random full_name, email, password combinations
    - Verify: resulting profile has role='MEMBER' and elo_rating=1200
    - **Validates: Requirements 1.4, 14.1, 14.3**

  - [ ]* 13.4 Write property test cho Transaction round-trip (Property 10)
    - **Property 10: Transaction data round-trip integrity**
    - Generate valid transactions (description, amount > 0, type, category, date)
    - Verify: stored record matches input exactly, created_by = admin's user ID
    - **Validates: Requirements 8.5**

- [x] 14. Final integration wiring và responsive polish
  - [x] 14.1 Wire tất cả pages vào router và verify navigation
    - Đảm bảo tất cả routes hoạt động: login → dashboard → leaderboard → record → history → profile → finance → report
    - Sidebar navigation highlights active page
    - BottomNav hiển thị trên mobile, Sidebar trên desktop
    - Admin routes chỉ accessible khi role = ADMIN
    - _Requirements: 11.3, 11.4, 11.5, 12.1, 12.2, 12.3, 12.4, 12.5_

  - [x] 14.2 Implement responsive breakpoints
    - Desktop (≥1024px): Sidebar visible, full table layouts
    - Tablet (768-1023px): Sidebar collapsible, adjusted grid layouts
    - Mobile (<768px): BottomNav thay Sidebar, stacked layouts, horizontal scroll cho tables
    - Đảm bảo touch targets đủ lớn trên mobile
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5_

- [x] 15. Final checkpoint — Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document (10 properties)
- Unit tests validate specific examples and edge cases
- Database functions (`calculate_elo`, `record_match`, `get_financial_summary`) contain core business logic and are tested via property-based tests
- RLS policies enforce authorization at database level — no additional application-level checks needed for data access
- Mockup files in `/mockups/` serve as the UI reference for all frontend components
