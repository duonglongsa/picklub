# Implementation Plan: Transaction Lookup

## Overview

Implement the Transaction Lookup feature as a new page (`/transactions`) with two tab views: Monthly Dues View (member × month payment matrix) and Other Contributions View (filterable non-dues INCOME list). The implementation builds from utility functions up through the service layer to UI components, then wires everything together with routing and navigation.

## Tasks

- [x] 1. Create description parser utility
  - [x] 1.1 Implement `parseDescription` and `extractDuesMonth` functions in `src/utils/descriptionParser.ts`
    - `parseDescription(description)` splits on first " - " delimiter, returns `{ memberName, content }`
    - If no delimiter found, returns full description as `memberName` and empty string as `content`
    - `extractDuesMonth(description, transactionDate)` extracts target month from "tháng M/YYYY" pattern
    - Falls back to `transactionDate.substring(0, 7)` if pattern not found
    - _Requirements: 5.1, 5.2, 5.3, 5.4_

  - [ ]* 1.2 Write property test: Description parser round-trip
    - **Property 1: Description parser round-trip**
    - For any two non-empty strings `name` and `content` where neither contains " - ", constructing `name + " - " + content` and parsing SHALL yield the original `name` and `content`
    - **Validates: Requirements 5.1, 5.3, 5.4**

  - [ ]* 1.3 Write property test: Description parser fallback for missing delimiter
    - **Property 2: Description parser fallback for missing delimiter**
    - For any string without " - ", `parseDescription` SHALL return the full string as `memberName` and empty string as `content`
    - **Validates: Requirements 5.2**

- [x] 2. Add `getMembers` service function
  - [x] 2.1 Add `getMembers()` function to `src/services/leaderboard.ts`
    - Query `profiles` table, select all columns, order by `full_name` ascending
    - Return `Profile[]` (using existing type from `database.types.ts`)
    - _Requirements: 2.2_

- [x] 3. Implement MonthlyDuesView component
  - [x] 3.1 Create `src/pages/TransactionLookupPage.tsx` with tab navigation shell
    - Implement `LookupTab` state ('dues' | 'contributions')
    - Render `PageHeader` with title "Tra soát giao dịch"
    - Render tab buttons: "Quỹ tháng" and "Đóng góp khác"
    - Conditionally render the active view based on selected tab
    - Fetch transactions (via `getTransactions()`) and members (via `getMembers()`) on mount
    - Handle loading, error, and empty states
    - _Requirements: 4.1, 4.2, 4.4_

  - [x] 3.2 Implement `MonthlyDuesView` component within `src/pages/TransactionLookupPage.tsx`
    - Accept `transactions` and `members` as props
    - Filter transactions to `category === 'Hội phí'` and `type === 'INCOME'`
    - Build dues matrix: for each member × month, determine paid/unpaid status using `parseDescription` and `extractDuesMonth`
    - Render matrix table with members as rows, months as columns (chronological order)
    - Display "Đã đóng" (green) with amount and date for paid cells, "Chưa đóng" (red/orange) for unpaid
    - Render summary row with paid/unpaid counts per month
    - Implement month range filter (start/end month selectors)
    - Implement search input to filter members by name
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9_

  - [ ]* 3.3 Write property test: Dues matrix cell correctness
    - **Property 5: Dues matrix cell correctness**
    - A cell (member, month) is "paid" iff a matching 'Hội phí' transaction exists for that member and month
    - **Validates: Requirements 2.4, 2.5**

  - [ ]* 3.4 Write property test: Dues matrix completeness
    - **Property 6: Dues matrix completeness**
    - Every member from profiles appears as a row; row count equals member count
    - **Validates: Requirements 2.2**

  - [ ]* 3.5 Write property test: Month columns chronological order
    - **Property 7: Month columns are chronologically ordered**
    - For consecutive columns i and i+1, month[i] < month[i+1] lexicographically
    - **Validates: Requirements 2.3**

  - [ ]* 3.6 Write property test: Summary row invariant
    - **Property 8: Summary row invariant**
    - For any month column: `summary.paid + summary.unpaid === members.length`
    - **Validates: Requirements 2.7**

- [x] 4. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Implement ContributionsView component
  - [x] 5.1 Implement `ContributionsView` component within `src/pages/TransactionLookupPage.tsx`
    - Accept `transactions` as props
    - Filter to `type === 'INCOME'` and `category !== 'Hội phí'`
    - Display each contribution: contributor name (via `parseDescription`), date, description, amount, category
    - Sort by `transaction_date` descending by default
    - Implement category filter dropdown (Mạnh thường quân, Khác)
    - Implement date range filter (from/to date inputs)
    - Implement contributor name search input
    - Display total contribution amount for current filter selection
    - Show "Không tìm thấy giao dịch" when no results match
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 1.1, 1.2, 1.3, 1.4, 1.5_

  - [ ]* 5.2 Write property test: Transaction filter completeness and soundness
    - **Property 3: Transaction filter completeness and soundness**
    - Filtering by member name returns exactly those transactions whose parsed `memberName` contains the search string (case-insensitive)
    - **Validates: Requirements 1.2, 3.7**

  - [ ]* 5.3 Write property test: Filtered total equals sum of amounts
    - **Property 4: Filtered total equals sum of amounts**
    - The displayed total equals the arithmetic sum of `amount` for all transactions passing the filter
    - **Validates: Requirements 1.3, 3.5**

  - [ ]* 5.4 Write property test: Contributions filter excludes dues
    - **Property 9: Contributions filter excludes dues**
    - The contributions view only shows transactions where `type === 'INCOME'` AND `category !== 'Hội phí'`
    - **Validates: Requirements 3.1**

  - [ ]* 5.5 Write property test: Contributions default sort order
    - **Property 10: Contributions default sort order**
    - Without explicit sort override, transactions are ordered by `transaction_date` descending
    - **Validates: Requirements 3.6**

- [x] 6. Integrate routing and navigation
  - [x] 6.1 Add route and navigation links
    - Add `<Route path="/transactions" element={<TransactionLookupPage />} />` in `App.tsx` within the protected Layout routes (Finance section)
    - Add "Tra soát" navigation item to `Sidebar.tsx` in the `NAV_ADMIN` array with appropriate icon
    - Add navigation link to `BottomNav.tsx` if appropriate, or keep it sidebar-only for admin
    - _Requirements: 4.3, 4.4_

- [x] 7. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- The design specifies TypeScript throughout — all implementations use TypeScript
- Property tests use `fast-check` library (already in project dependencies)
- Property test files go in `src/__tests__/properties/`
- No database migrations needed — feature uses existing `transactions` and `profiles` tables
- Client-side filtering approach — all data fetched once, filtered in browser
