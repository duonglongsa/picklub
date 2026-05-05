# Tech Stack

## Frontend
- **React 19** with TypeScript (strict mode)
- **Vite 6** — bundler and dev server
- **React Router v7** — client-side routing (BrowserRouter)
- **CSS** — plain CSS with custom properties (design tokens), no CSS-in-JS or utility frameworks
- **Fonts**: Bricolage Grotesque (headings), Manrope (body)
- **Color system**: OKLCH color space throughout

## Backend
- **Supabase** — Auth, PostgreSQL database, and client SDK (`@supabase/supabase-js` v2)
- Database logic lives in SQL migrations under `supabase/migrations/`
- RLS (Row Level Security) policies enforce access control at the database level
- Complex operations use PostgreSQL functions (e.g., `record_match`, `calculate_elo`, `get_financial_summary`)

## Testing
- **Vitest** — test runner (jsdom environment, globals enabled)
- **React Testing Library** — component testing (`@testing-library/react`, `@testing-library/jest-dom`)
- **fast-check** — property-based testing
- Test setup file: `src/test-setup.ts`

## Linting
- **ESLint 9** with `typescript-eslint`, `react-hooks`, and `react-refresh` plugins

## Environment Variables
- `VITE_SUPABASE_URL` — Supabase project URL
- `VITE_SUPABASE_ANON_KEY` — Supabase anonymous key
- Defined in `.env`, prefixed with `VITE_` for client-side access

## Common Commands

| Command             | Description                        |
|---------------------|------------------------------------|
| `npm run dev`       | Start Vite dev server              |
| `npm run build`     | Type-check (`tsc -b`) then build   |
| `npm run test`      | Run tests once (`vitest --run`)    |
| `npm run test:watch`| Run tests in watch mode            |
| `npm run lint`      | Run ESLint                         |
| `npm run preview`   | Preview production build           |

## TypeScript Configuration
- Target: ES2020
- Strict mode enabled (`strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`)
- JSX: react-jsx (automatic runtime)
- Module resolution: bundler
