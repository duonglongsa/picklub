# Implementation Plan

- [x] 1. Write bug condition exploration test
  - **Property 1: Bug Condition** — Dark mode renders light-only inline styles
  - **CRITICAL**: This test MUST FAIL on unfixed code — failure confirms the bug exists
  - **DO NOT attempt to fix the test or the code when it fails**
  - **NOTE**: This test encodes the expected behavior — it will validate the fix when it passes after implementation
  - **GOAL**: Surface counterexamples that demonstrate the bug exists
  - **Scoped PBT Approach**: Scope the property to the concrete failing cases: dark mode + each affected component (DashboardPage, LeaderboardPage, RecordMatchPage, Sidebar)
  - Test file: `src/__tests__/properties/dark-mode-bug-condition.test.tsx`
  - Use `fast-check` to generate random notification lists (varying unread/read states) and render DashboardPage in dark mode (`document.documentElement.setAttribute('data-theme', 'dark')`); assert unread notifications do NOT use inline `var(--court-50)` background but instead use a CSS class like `.notification-unread`
  - Render LeaderboardPage in dark mode with a mocked current user in the leaderboard; assert the current user's `<tr>` does NOT have inline `style` with `var(--court-50)` but instead uses a CSS class like `.highlight-row`
  - Render RecordMatchPage in dark mode; assert the "Đội của bạn" panel does NOT have inline `background: 'var(--court-50)'` and the labels do NOT have inline `color: 'var(--court-700)'` but instead use CSS classes `.team-panel` and `.team-panel-label`
  - Assert Sidebar renders a theme toggle button (will fail on unfixed code since Sidebar has no toggle)
  - Run test on UNFIXED code
  - **EXPECTED OUTCOME**: Test FAILS (this is correct — it proves the bug exists)
  - Document counterexamples found: inline styles contain `var(--court-50)` / `var(--court-700)`, Sidebar has no theme toggle
  - Mark task complete when test is written, run, and failure is documented
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6_

- [x] 2. Write preservation property tests (BEFORE implementing fix)
  - **Property 2: Preservation** — Light mode appearance unchanged
  - **IMPORTANT**: Follow observation-first methodology
  - Test file: `src/__tests__/properties/dark-mode-preservation.test.tsx`
  - Observe on UNFIXED code: DashboardPage in light mode renders unread notifications with inline `background: 'var(--court-50)'` and read notifications with `var(--surface-2)`
  - Observe on UNFIXED code: LeaderboardPage in light mode renders current user row with inline `background: 'var(--court-50)'`
  - Observe on UNFIXED code: RecordMatchPage in light mode renders team panel with `background: 'var(--court-50)'` and label with `color: 'var(--court-700)'`
  - Observe on UNFIXED code: Topbar renders theme toggle button with sun/moon icon
  - Write property-based tests with `fast-check`: for all random notification lists in light mode, unread notifications render with a green-tinted highlight background (either via inline `var(--court-50)` or via `.notification-unread` class that resolves to the same value)
  - Write property-based test: for all random leaderboard entries in light mode, the current user's row has a highlight background
  - Write property-based test: for all light-mode renders of RecordMatchPage, team panel has a green-tinted background and label has dark green text
  - Write test: Topbar still renders theme toggle with correct icon based on `dark` prop
  - Verify tests pass on UNFIXED code
  - **EXPECTED OUTCOME**: Tests PASS (this confirms baseline behavior to preserve)
  - Mark task complete when tests are written, run, and passing on unfixed code
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_

- [x] 3. Fix dark mode inline styles and add Sidebar theme toggle

  - [x] 3.1 Add theme-aware CSS classes and variables to `src/styles.css`
    - Add `--highlight-bg` and `--highlight-text` variables to light theme block: `--highlight-bg: var(--court-50)`, `--highlight-text: var(--court-700)`
    - Add `--highlight-bg` and `--highlight-text` to dark theme block: `--highlight-bg: oklch(0.62 0.18 145 / 0.12)`, `--highlight-text: var(--court-300)`
    - Add `.notification-unread` class with `background: var(--highlight-bg)`
    - Add `.highlight-row` class with `background: var(--highlight-bg)`
    - Add `.team-panel` class with `background: var(--highlight-bg)`, `padding: 14px`, `border: 1px solid var(--border)`, `border-radius: 12px`
    - Add `.team-panel-label` class with `color: var(--highlight-text)`
    - Add `--podium-gold`, `--podium-silver`, `--podium-bronze` variables with dark mode overrides for adequate contrast on dark card surfaces
    - _Bug_Condition: isBugCondition(input) where theme="dark" AND component uses inline var(--court-50) or var(--court-700)_
    - _Expected_Behavior: Dark mode renders theme-appropriate colors via CSS classes with [data-theme="dark"] overrides_
    - _Preservation: Light mode values match original var(--court-50) and var(--court-700) exactly_
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 3.1, 3.2, 3.3_

  - [x] 3.2 Replace inline styles in `src/pages/DashboardPage.tsx`
    - In the notification rendering loop, replace `background: n.unread ? 'var(--court-50)' : 'var(--surface-2)'` with conditional className: apply `.notification-unread` class when `n.unread` is true, keep `var(--surface-2)` background for read notifications
    - Remove the inline `background` style for unread notifications; use className instead
    - _Bug_Condition: theme="dark" AND notification.unread=true AND inline background='var(--court-50)'_
    - _Expected_Behavior: Unread notifications use .notification-unread class which resolves to theme-aware highlight_
    - _Preservation: Light mode unread notifications still show green-tinted background via --highlight-bg = var(--court-50)_
    - _Requirements: 2.1, 3.1_

  - [x] 3.3 Replace inline styles in `src/pages/LeaderboardPage.tsx`
    - Replace `style={isMe ? { background: 'var(--court-50)' } : {}}` on the `<tr>` with conditional className: apply `.highlight-row` class when `isMe` is true
    - Replace hardcoded `PODIUM_STYLES` colors with CSS variables (`--podium-gold`, `--podium-silver`, `--podium-bronze`) or `var(--highlight-text)` so podium rank numbers have adequate contrast in dark mode
    - _Bug_Condition: theme="dark" AND isMe=true AND inline background='var(--court-50)'; theme="dark" AND podium colors hardcoded for light backgrounds_
    - _Expected_Behavior: Current user row uses .highlight-row class; podium colors use theme-aware variables_
    - _Preservation: Light mode row highlight and podium colors remain identical_
    - _Requirements: 2.2, 2.3, 3.2_

  - [x] 3.4 Replace inline styles in `src/pages/RecordMatchPage.tsx`
    - Replace `background: 'var(--court-50)'` on the "Đội của bạn" panel div with `.team-panel` class
    - Replace `color: 'var(--court-700)'` on the "Đội của bạn" label with `.team-panel-label` class
    - Replace `color: 'var(--court-700)'` on the "BẠN" span with `.team-panel-label` class
    - Remove the corresponding inline style properties; use className instead
    - _Bug_Condition: theme="dark" AND team panel uses inline var(--court-50) background and var(--court-700) text_
    - _Expected_Behavior: Team panel uses .team-panel and .team-panel-label classes with dark mode overrides_
    - _Preservation: Light mode team panel appearance unchanged_
    - _Requirements: 2.4, 2.5, 3.3_

  - [x] 3.5 Add theme toggle to `src/components/Sidebar.tsx`
    - Add `dark: boolean` and `onToggleTheme: () => void` props to the Sidebar component interface
    - Add a theme toggle button (using existing `.theme-toggle` CSS class and `Icon` component with `sun`/`moon` icon) above the logout button
    - Button title: `dark ? 'Chế độ sáng' : 'Chế độ tối'`
    - _Bug_Condition: viewport >= 1024 AND Sidebar has no theme toggle_
    - _Expected_Behavior: Sidebar renders a visible, functional theme toggle button_
    - _Preservation: Sidebar layout, navigation items, and user card remain unchanged_
    - _Requirements: 2.6, 3.6_

  - [x] 3.6 Pass theme props from `src/App.tsx` to Sidebar
    - In the `Layout` component, pass `dark={dark}` and `onToggleTheme={toggleTheme}` to `<Sidebar />`
    - _Bug_Condition: Layout does not pass theme state to Sidebar_
    - _Expected_Behavior: Sidebar receives dark and onToggleTheme props from Layout_
    - _Preservation: Topbar still receives dark and onToggleTheme props as before_
    - _Requirements: 2.6_

  - [x] 3.7 Verify bug condition exploration test now passes
    - **Property 1: Expected Behavior** — Dark mode renders theme-appropriate colors
    - **IMPORTANT**: Re-run the SAME test from task 1 — do NOT write a new test
    - The test from task 1 encodes the expected behavior
    - When this test passes, it confirms the expected behavior is satisfied
    - Run bug condition exploration test from step 1: `npx vitest --run src/__tests__/properties/dark-mode-bug-condition.test.tsx`
    - **EXPECTED OUTCOME**: Test PASSES (confirms bug is fixed)
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_

  - [x] 3.8 Verify preservation tests still pass
    - **Property 2: Preservation** — Light mode appearance unchanged
    - **IMPORTANT**: Re-run the SAME tests from task 2 — do NOT write new tests
    - Run preservation property tests from step 2: `npx vitest --run src/__tests__/properties/dark-mode-preservation.test.tsx`
    - **EXPECTED OUTCOME**: Tests PASS (confirms no regressions)
    - Confirm all tests still pass after fix (no regressions)
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_

- [x] 4. Checkpoint — Ensure all tests pass
  - Run full test suite: `npx vitest --run`
  - Ensure all existing unit tests still pass (DashboardPage, LeaderboardPage, shell-components, etc.)
  - Ensure both property-based test files pass (bug condition + preservation)
  - Ask the user if questions arise
