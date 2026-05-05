# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # Start Vite dev server
npm run build        # TypeScript check (tsc -b) then Vite build
npm run lint         # Run ESLint
npm run test         # Run tests once with Vitest
npm run test:watch   # Run tests in watch mode
npm run preview      # Preview production build
```

To run a single test file:
```bash
npx vitest run src/__tests__/unit/formatters.test.ts
```

## Environment

Copy `.env.example` to `.env` and fill in:
```
VITE_SUPABASE_URL=<supabase-project-url>
VITE_SUPABASE_ANON_KEY=<supabase-anon-key>
```

## Architecture

**Stack:** React 19 + TypeScript (strict) + Vite, with Supabase (PostgreSQL + Auth) as the backend.

**Layers:**

- `src/pages/` — Route-level components. Each page fetches its own data from services.
- `src/components/` — Reusable UI: `StatTile`, `TierBadge`, `PlayerChip`, `ScoreSets`, `Sparkline`, `Icon`.
- `src/services/` — All Supabase calls live here. Complex operations use Supabase RPCs (`record_match`, `approve_match`, `get_financial_summary`); simpler reads query tables directly.
- `src/contexts/AuthContext.tsx` — Global auth state. Wraps Supabase auth listeners and exposes `useAuth()`. Profile is fetched asynchronously to avoid blocking the SDK.
- `src/lib/` — Supabase client (`supabase.ts`), generated DB types (`database.types.ts`), error mapping (`error-handler.ts`).
- `src/utils/` — Pure helpers: `formatters.ts` (VND currency, Vietnamese dates), `tiers.ts` (ELO → Bronze/Silver/Gold/Platinum/Diamond).

**Routing:** React Router v7. `ProtectedRoute` wraps authenticated pages; `AdminRoute` wraps admin-only pages. Layout components (Sidebar, Topbar, BottomNav) wrap all authenticated routes.

**Auth flow:** Supabase email/password auth. On signup, a database trigger (`002_handle_new_user_trigger.sql`) auto-creates a profile row in `public.profiles`. Auth state propagates via `AuthContext`.

**Match lifecycle:** Matches start as `PENDING`, requiring admin approval before ELO ratings update. The `record_match()` RPC inserts the match + sets + player rows atomically. `approve_match()` triggers `calculate_elo()` to update ratings.

## Database

Migrations live in `supabase/migrations/`. The schema has five main tables: `profiles`, `matches`, `match_players`, `match_sets`, `transactions`. Row-Level Security is enforced — members can read leaderboard/match data but only admins can approve matches or manage finances.

`src/lib/database.types.ts` contains generated TypeScript types for all tables and RPCs. Keep this in sync when adding migrations.

## Testing

Tests are in `src/__tests__/` organized as `unit/`, `properties/`, `integration/`. The setup file is `src/__tests__/setup.test.ts`. Property-based tests use `fast-check` and cover dark mode persistence behavior.

Vitest runs in jsdom environment. Components are tested with `@testing-library/react`.

## Theming

CSS design tokens use the OKLch color space in `src/styles.css`. Dark/light mode is toggled via `data-theme` attribute on `<html>`, persisted to `localStorage`. First load auto-detects `prefers-color-scheme`.

## UI Language

The app UI is in Vietnamese. Error messages are localized via `src/lib/error-handler.ts` which maps Supabase error codes to Vietnamese strings. Keep new error messages in Vietnamese.
