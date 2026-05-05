# Design Document: Transaction Lookup

## Overview

The Transaction Lookup feature adds a dedicated page (`/transactions`) to the KTUD Pickleball app for auditing and looking up financial transactions by contributor. It provides two specialized views:

1. **Monthly Dues View (Quỹ tháng)** — A matrix table showing member × month payment status for the mandatory monthly club fee ("Hội phí").
2. **Other Contributions View (Đóng góp khác)** — A filterable list of non-dues INCOME transactions (sponsors, fines, bets).

Both views rely on a shared **description parser** utility that extracts member names from the existing transaction description format (`"Tên - Nội dung"`). No database schema changes are required — the feature works entirely with the existing `transactions` and `profiles` tables.

### Key Design Decisions

- **Client-side filtering**: All transactions are fetched once and filtered in the browser. The dataset is small (< 200 transactions for a club) so this avoids complex server-side queries and provides instant filter feedback.
- **Description-based attribution**: Member names are extracted from the `description` field rather than adding a foreign key. This preserves backward compatibility with existing data and the current `AddTransactionModal` workflow.
- **No new database migrations**: The existing schema and RLS policies already support the required queries.
- **Tab-based navigation**: A single page with tabs keeps the feature cohesive and avoids route proliferation.

## Architecture

```mermaid
graph TD
    subgraph "React Components"
        TLP[TransactionLookupPage]
        TLP --> TabNav[Tab Navigation]
        TLP --> MDV[MonthlyDuesView]
        TLP --> CV[ContributionsView]
    end

    subgraph "Service Layer"
        FS[finance.ts - getTransactions]
        LS[leaderboard.ts - getMembers]
    end

    subgraph "Utilities"
        DP[descriptionParser.ts]
        FM[formatters.ts]
    end

    subgraph "Data Source"
        TX[(transactions table)]
        PR[(profiles table)]
    end

    MDV --> FS
    MDV --> LS
    MDV --> DP
    CV --> FS
    CV --> DP
    TLP --> FM
    FS --> TX
    LS --> PR
```

### Data Flow

1. `TransactionLookupPage` mounts → fetches all transactions and all member profiles in parallel
2. Data is passed to the active tab's view component
3. Each view applies client-side filters (search, category, date range)
4. The `parseDescription` utility extracts member names from transaction descriptions
5. Monthly Dues View builds a matrix by cross-referencing members × months × filtered transactions
6. Contributions View filters for non-dues INCOME and displays as a sorted list

## Components and Interfaces

### Component Hierarchy

```
TransactionLookupPage (route: /transactions)
├── PageHeader (title, subtitle)
├── Tab Navigation ("Quỹ tháng" | "Đóng góp khác")
├── MonthlyDuesView (when tab = "dues")
│   ├── MonthRangeFilter (start month, end month selectors)
│   ├── SearchInput (filter by member name)
│   └── DuesMatrix (table: members × months)
│       ├── Header row (month columns)
│       ├── Member rows (status cells)
│       └── Summary row (paid/unpaid counts)
└── ContributionsView (when tab = "contributions")
    ├── FilterBar (category, date range, contributor search)
    ├── TotalDisplay (sum of filtered contributions)
    └── ContributionsList (table of contributions)
```

### Component Interfaces

```typescript
// TransactionLookupPage — no props, uses hooks for data
// Route: /transactions

// Tab state
type LookupTab = 'dues' | 'contributions'

// MonthlyDuesView
interface MonthlyDuesViewProps {
  transactions: Transaction[]
  members: Profile[]
}

// ContributionsView
interface ContributionsViewProps {
  transactions: Transaction[]
}

// Shared filter components
interface SearchInputProps {
  value: string
  onChange: (value: string) => void
  placeholder: string
}

interface MonthRangeFilterProps {
  startMonth: string  // "YYYY-MM"
  endMonth: string    // "YYYY-MM"
  onStartChange: (month: string) => void
  onEndChange: (month: string) => void
  availableMonths: string[]
}
```

### New Service Function

```typescript
// Added to src/services/leaderboard.ts (or a new members service)
export async function getMembers(): Promise<Profile[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('full_name', { ascending: true })

  if (error) throw error
  return data ?? []
}
```

The existing `getTransactions()` in `finance.ts` already returns all transactions ordered by date descending. We reuse it as-is.

### Routing Integration

```typescript
// In App.tsx, add within the protected Layout routes:
<Route path="/transactions" element={<TransactionLookupPage />} />
```

The route sits alongside `/finance` and `/report` in the Finance section. Navigation links are added to `Sidebar.tsx` and `BottomNav.tsx`.

## Data Models

### Description Parser Utility

```typescript
// src/utils/descriptionParser.ts

export interface ParsedDescription {
  memberName: string
  content: string
}

/**
 * Extracts member name and content from a transaction description.
 * Format: "Tên thành viên - Nội dung giao dịch"
 * Splits on the FIRST " - " delimiter only.
 * If no delimiter found, returns full description as memberName.
 */
export function parseDescription(description: string): ParsedDescription {
  const delimiterIndex = description.indexOf(' - ')
  if (delimiterIndex === -1) {
    return { memberName: description, content: '' }
  }
  return {
    memberName: description.substring(0, delimiterIndex),
    content: description.substring(delimiterIndex + 3), // skip " - "
  }
}
```

### Monthly Dues Matrix Construction

```typescript
// Types for the dues matrix

interface DuesCell {
  status: 'paid' | 'unpaid'
  amount?: number
  transactionDate?: string
}

interface DuesMatrixRow {
  member: Profile
  cells: Record<string, DuesCell>  // key: "YYYY-MM"
}

interface DuesMatrix {
  months: string[]          // sorted chronologically, e.g. ["2026-04", "2026-05", "2026-06"]
  rows: DuesMatrixRow[]
  summary: Record<string, { paid: number; unpaid: number }>
}
```

**Matrix construction algorithm:**

1. Filter transactions to only `category === 'Hội phí'` and `type === 'INCOME'`
2. For each dues transaction, parse the description to extract the member name
3. Extract the month from `transaction_date` (first 7 chars: `"YYYY-MM"`)
4. Build a lookup map: `Map<memberName, Map<month, { amount, date }>>` 
5. Determine the month range (from filter or from min/max transaction dates)
6. For each member × month combination, check the lookup map to determine paid/unpaid status
7. Compute summary counts per month

**Member matching strategy:**
- Extract `memberName` from transaction description using `parseDescription()`
- Match against `profile.full_name` using case-insensitive substring matching
- This handles cases like "A Sơn" matching "Đoàn Việt Sơn" when the description uses a nickname

### Contributions Filtering

```typescript
// Filter logic for contributions view

function getContributions(transactions: Transaction[]): Transaction[] {
  return transactions.filter(
    (t) => t.type === 'INCOME' && t.category !== 'Hội phí'
  )
}

// Additional filters applied on top:
// - category filter: t.category === selectedCategory
// - date range: t.transaction_date >= startDate && t.transaction_date <= endDate
// - contributor search: parseDescription(t.description).memberName includes searchTerm
```

### Month Extraction

```typescript
/**
 * Extracts "YYYY-MM" from a transaction_date string.
 * Also parses month references from description like "tháng 4/2026" → "2026-04"
 */
export function extractMonth(transactionDate: string): string {
  return transactionDate.substring(0, 7)
}

/**
 * Extracts the target month from a dues description.
 * Pattern: "Tên - Hội phí tháng M/YYYY"
 * Falls back to transaction_date month if pattern not found.
 */
export function extractDuesMonth(description: string, transactionDate: string): string {
  const match = description.match(/tháng\s+(\d{1,2})\/(\d{4})/)
  if (match) {
    const month = match[1].padStart(2, '0')
    const year = match[2]
    return `${year}-${month}`
  }
  return transactionDate.substring(0, 7)
}
```

This is important because a member may pay for a future month (e.g., paying in April for May's dues). The description contains the target month ("Hội phí tháng 5/2026") which should be used for matrix placement.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Description parser round-trip

*For any* two non-empty strings `name` and `content` where neither contains the substring " - ", constructing a description as `name + " - " + content` and then parsing it with `parseDescription` SHALL yield `memberName === name` and `content === content`. Furthermore, for descriptions with multiple " - " delimiters, only the first occurrence is used as the split point.

**Validates: Requirements 5.1, 5.3, 5.4**

### Property 2: Description parser fallback for missing delimiter

*For any* string that does not contain the substring " - ", calling `parseDescription` SHALL return the full string as `memberName` and an empty string as `content`.

**Validates: Requirements 5.2**

### Property 3: Transaction filter completeness and soundness

*For any* list of transactions and any search string, filtering transactions by member name SHALL return exactly those transactions whose parsed `memberName` contains the search string (case-insensitive). No matching transaction is omitted, and no non-matching transaction is included.

**Validates: Requirements 1.2, 3.7**

### Property 4: Filtered total equals sum of amounts

*For any* list of transactions and any applied filter, the displayed total amount SHALL equal the arithmetic sum of the `amount` field of all transactions that pass the filter.

**Validates: Requirements 1.3, 3.5**

### Property 5: Dues matrix cell correctness

*For any* set of members, months, and 'Hội phí' transactions, a cell at position (member, month) SHALL have status "paid" if and only if there exists a transaction with category 'Hội phí' whose parsed member name matches the member AND whose target month (extracted from description or transaction_date) equals the column month. Otherwise the cell SHALL have status "unpaid".

**Validates: Requirements 2.4, 2.5**

### Property 6: Dues matrix completeness

*For any* set of members from the profiles table, every member SHALL appear as a row in the dues matrix. The number of rows SHALL equal the number of members.

**Validates: Requirements 2.2**

### Property 7: Month columns are chronologically ordered

*For any* set of months displayed in the dues matrix, the columns SHALL be in strictly ascending chronological order (i.e., for consecutive columns i and i+1, month[i] < month[i+1] lexicographically).

**Validates: Requirements 2.3**

### Property 8: Summary row invariant

*For any* month column in the dues matrix, the sum of paid members and unpaid members SHALL equal the total number of members (rows). That is: `summary[month].paid + summary[month].unpaid === members.length`.

**Validates: Requirements 2.7**

### Property 9: Contributions filter excludes dues

*For any* list of transactions, the contributions view SHALL display only transactions where `type === 'INCOME'` AND `category !== 'Hội phí'`. No EXPENSE transactions and no 'Hội phí' transactions shall appear.

**Validates: Requirements 3.1**

### Property 10: Contributions default sort order

*For any* list of contributions displayed without explicit sort override, the transactions SHALL be ordered by `transaction_date` in descending order (most recent first). For any consecutive pair of displayed contributions, the first one's date SHALL be greater than or equal to the second one's date.

**Validates: Requirements 3.6**

## Error Handling

| Scenario | Handling |
|----------|----------|
| Network error fetching transactions | Display error message "Không thể tải dữ liệu. Vui lòng thử lại." with retry button |
| Network error fetching members | Same as above — both fetches fail gracefully |
| Empty transaction list | Show appropriate empty state per view |
| No matching transactions for search | Display "Không tìm thấy giao dịch" message |
| Description without " - " delimiter | Parser returns full description as member name — no error |
| Member in profiles but no transactions | Shows as "Chưa đóng" for all months in dues matrix |
| Transaction with unrecognized member name | Still displayed in contributions view; just won't match any profile row in dues matrix |

Error states follow the existing pattern from `FinancePage` and `ReportPage`: loading spinner → error card with retry → content.

## Testing Strategy

### Property-Based Tests (fast-check)

The feature is well-suited for property-based testing because:
- The description parser is a pure function with clear input/output behavior
- The filtering logic is deterministic and should hold across all possible inputs
- The matrix construction has clear invariants (completeness, correctness)

**Configuration:**
- Library: `fast-check` (already in project dependencies)
- Minimum 100 iterations per property test
- Test files in `src/__tests__/properties/`
- Tag format: `Feature: transaction-lookup, Property {N}: {title}`

**Property tests to implement:**
1. Description parser round-trip (Property 1)
2. Description parser fallback (Property 2)
3. Filter completeness and soundness (Property 3)
4. Filtered total correctness (Property 4)
5. Dues matrix cell correctness (Property 5)
6. Dues matrix completeness (Property 6)
7. Month column ordering (Property 7)
8. Summary row invariant (Property 8)
9. Contributions filter exclusion (Property 9)
10. Contributions sort order (Property 10)

### Unit Tests

Unit tests complement property tests for specific examples and edge cases:
- Parser with real transaction descriptions from seed data
- Parser with empty string input
- Month extraction from "tháng M/YYYY" pattern
- Tab switching behavior
- Empty state rendering
- Filter UI interactions

### Integration Tests

- Full page render with mocked Supabase data
- Tab navigation between views
- Route accessibility (within ProtectedRoute, not AdminRoute)
