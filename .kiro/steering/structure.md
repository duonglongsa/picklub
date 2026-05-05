# Project Structure

```
src/
├── main.tsx                  # App entry point
├── App.tsx                   # Root component — routing, layout shell, theme state
├── styles.css                # All CSS — design tokens, components, responsive breakpoints
├── test-setup.ts             # Vitest setup (imports jest-dom matchers)
├── vite-env.d.ts             # Vite type declarations
│
├── components/               # Shared UI components
│   ├── PageHeader.tsx        # Page title + subtitle + action buttons
│   ├── StatTile.tsx          # Metric display card
│   ├── Sparkline.tsx         # SVG sparkline chart
│   ├── TierBadge.tsx         # ELO tier pill (Bronze–Diamond)
│   ├── PlayerChip.tsx        # Avatar + name inline display
│   ├── ScoreSets.tsx         # Match score set display
│   ├── Icon.tsx              # SVG icon wrapper
│   ├── Sidebar.tsx           # Desktop sidebar navigation
│   ├── Topbar.tsx            # Mobile top bar
│   ├── BottomNav.tsx         # Mobile bottom navigation
│   ├── ProtectedRoute.tsx    # Auth guard (redirects to /login)
│   ├── AdminRoute.tsx        # Admin role guard
│   └── AddTransactionModal.tsx
│
├── pages/                    # Route-level page components
│   ├── DashboardPage.tsx
│   ├── LeaderboardPage.tsx
│   ├── RecordMatchPage.tsx
│   ├── HistoryPage.tsx
│   ├── ProfilePage.tsx
│   ├── FinancePage.tsx
│   ├── ReportPage.tsx
│   └── LoginPage.tsx
│
├── services/                 # Data access layer (Supabase queries)
│   ├── auth.ts               # Auth operations (signIn, signUp, signOut)
│   ├── leaderboard.ts        # Leaderboard + user profile stats
│   ├── matches.ts            # Match recording and history queries
│   └── finance.ts            # Transaction CRUD and summaries
│
├── contexts/
│   └── AuthContext.tsx        # React context for auth state + profile
│
├── lib/
│   ├── supabase.ts           # Supabase client singleton
│   ├── database.types.ts     # TypeScript types mirroring the DB schema
│   └── error-handler.ts      # Maps Supabase errors to Vietnamese messages
│
├── utils/
│   ├── tiers.ts              # ELO tier definitions and lookup
│   └── formatters.ts         # VND currency and date formatting
│
└── __tests__/
    ├── setup.test.ts
    ├── unit/                 # Unit tests for components, services, utils
    ├── integration/          # Integration tests
    └── properties/           # Property-based tests (fast-check)

supabase/
└── migrations/               # Numbered SQL migrations (001_, 002_, ...)
    ├── 001_initial_schema.sql
    ├── 002_handle_new_user_trigger.sql
    ├── 003_rls_policies.sql
    └── ...

mockups/                      # Static HTML/JSX design mockups (reference only)
```

## Key Conventions

- **Components** are named exports (e.g., `export function PageHeader`). Pages use default exports.
- **Services** are plain async functions, not classes. Each service file groups related Supabase queries.
- **Styling** uses a single `styles.css` with CSS custom properties. No component-scoped CSS modules. Theme switching is via `data-theme` attribute on `<html>`.
- **Routing** is flat — all routes defined in `App.tsx`. Protected routes wrap content with `ProtectedRoute` using `<Outlet />`.
- **Database types** are manually maintained in `database.types.ts` to mirror the Supabase schema.
- **Migrations** are sequentially numbered (`001_`, `002_`, etc.) plain SQL files.
- **Tests** are organized by type: `unit/`, `integration/`, `properties/`. Test files use the pattern `*.test.ts(x)`.
