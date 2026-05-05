# Theme Dark Mode Fix — Bugfix Design

## Overview

Several components in the KTUD Pickleball app use `var(--court-50)` and `var(--court-700)` directly in inline styles to create highlight backgrounds and label colors. These CSS custom properties are defined in `:root` and do not change between light and dark themes. Because inline styles have the highest specificity, `[data-theme="dark"]` CSS selectors cannot override them. The result is bright, light-mode-only colors appearing on dark backgrounds — poor contrast, broken visual hierarchy, and unreadable text.

Additionally, the theme toggle button only exists in the `Topbar` component (visible on mobile), while the `Sidebar` (visible on desktop ≥ 1024px) has no toggle, leaving desktop users unable to switch themes.

The fix uses a combination approach: introduce new theme-aware CSS classes for the most common highlight patterns (`.highlight-row`, `.team-panel`, `.notification-unread`) and theme-aware CSS variables (`--highlight-bg`, `--highlight-text`) for one-off uses. Components then replace inline `var(--court-50)` / `var(--court-700)` references with these classes or variables. The Sidebar receives a theme toggle button wired to the existing `dark` / `toggleTheme` state in `Layout`.

## Glossary

- **Bug_Condition (C)**: The condition that triggers the bug — when `data-theme="dark"` is set on `<html>` AND a component renders an inline style referencing a light-only CSS variable (`--court-50`, `--court-700`) or when a desktop user has no theme toggle available
- **Property (P)**: The desired behavior — dark-mode-aware backgrounds/text that provide adequate contrast on dark surfaces, and a visible theme toggle on desktop
- **Preservation**: Existing light-mode appearance, mobile Topbar toggle, and pages unaffected by the bug (ProfilePage, FinancePage, ReportPage) must remain unchanged
- **`var(--court-50)`**: CSS custom property `oklch(0.97 0.04 145)` — a very light green, defined in `:root`, does not change in `[data-theme="dark"]`
- **`var(--court-700)`**: CSS custom property `oklch(0.42 0.13 145)` — a dark green, defined in `:root`, does not change in `[data-theme="dark"]`
- **Inline style specificity**: Inline `style` attributes override all CSS selectors regardless of specificity, so `[data-theme="dark"]` rules cannot override them

## Bug Details

### Bug Condition

The bug manifests when the application is in dark mode (`data-theme="dark"`) and a component renders an inline `style` attribute that references `var(--court-50)` or `var(--court-700)`. These variables resolve to the same light-mode values regardless of theme, producing bright backgrounds and dark text on dark surfaces. A secondary bug manifests when a desktop user (viewport ≥ 1024px) cannot access the theme toggle because it only exists in the hidden `Topbar`.

**Formal Specification:**
```
FUNCTION isBugCondition(input)
  INPUT: input of type { theme: string, component: string, viewport: number }
  OUTPUT: boolean

  // Visual bug: dark mode + inline light-only variable
  visualBug :=
    input.theme == "dark"
    AND component IN ["DashboardPage", "LeaderboardPage", "RecordMatchPage"]
    AND componentUsesInlineLightVariable(input.component)

  // Toggle bug: desktop viewport + no sidebar toggle
  toggleBug :=
    input.viewport >= 1024
    AND sidebarHasNoThemeToggle()

  RETURN visualBug OR toggleBug
END FUNCTION
```

### Examples

- **DashboardPage unread notification**: In dark mode, a notification with `unread: true` renders `background: var(--court-50)` → bright `oklch(0.97 0.04 145)` on a dark `oklch(0.22 0.018 145)` surface. Expected: a subtle dark-mode-aware highlight like `oklch(0.62 0.18 145 / 0.12)`.
- **LeaderboardPage current user row**: In dark mode, the `<tr>` for the logged-in user renders `style={{ background: 'var(--court-50)' }}` → bright row on dark table. Expected: a muted highlight that stands out without being blinding.
- **RecordMatchPage team panel**: In dark mode, the "Đội của bạn" panel renders `background: 'var(--court-50)'` and the "BẠN" label renders `color: 'var(--court-700)'` → light background + dark text on dark surface. Expected: dark-mode-aware background and light text.
- **Desktop theme toggle**: On viewport ≥ 1024px, the Sidebar is visible but has no toggle; the Topbar (which has the toggle) is `display: none`. Expected: a theme toggle button in the Sidebar.

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**
- Light mode appearance of all affected components must remain identical (same `--court-50` background, same `--court-700` text)
- Mobile Topbar theme toggle must continue to work as before
- Pages not affected by the bug (ProfilePage, FinancePage, ReportPage, HistoryPage, LoginPage) must render identically
- The existing `[data-theme="dark"] .nav-item.active` CSS override must continue to work
- Mouse clicks, form submissions, navigation, and all interactive behavior must be unaffected
- Podium card layout, sparkline rendering, and table structure must remain unchanged

**Scope:**
All inputs where `data-theme="light"` is active, or where the component does not use inline light-only variables, should be completely unaffected by this fix. This includes:
- All light-mode rendering across every page
- Dark-mode rendering of components that already use theme-aware variables (e.g., `var(--surface-2)`, `var(--text-muted)`)
- Mobile layout and Topbar behavior

## Hypothesized Root Cause

Based on the bug analysis, the root causes are:

1. **Inline styles with non-theme-aware variables**: Components use `style={{ background: 'var(--court-50)' }}` and `style={{ color: 'var(--court-700)' }}` directly. The `--court-50` and `--court-700` variables are defined only in `:root` and have no `[data-theme="dark"]` overrides. Even if overrides were added, inline styles would still win due to CSS specificity rules.

2. **No CSS classes for common highlight patterns**: The codebase lacks reusable CSS classes for "highlighted row", "team panel", and "unread notification" patterns. Each component reinvents the styling inline, making it impossible to apply theme-specific overrides.

3. **Missing Sidebar theme toggle**: The `Sidebar` component does not accept `dark` / `onToggleTheme` props and has no toggle button. The `Layout` component in `App.tsx` manages theme state but only passes it to `Topbar`, not `Sidebar`.

4. **Podium colors are hardcoded oklch values**: `PODIUM_STYLES` in `LeaderboardPage.tsx` uses literal oklch color strings that were chosen for light backgrounds and may have insufficient contrast on dark card surfaces.

## Correctness Properties

Property 1: Bug Condition — Dark mode renders theme-appropriate colors

_For any_ component rendering where `data-theme="dark"` is active and the component previously used inline `var(--court-50)` or `var(--court-700)`, the fixed component SHALL render dark-mode-aware colors (via CSS classes or theme-aware variables) that provide adequate visual contrast against dark surfaces.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5**

Property 2: Preservation — Light mode appearance unchanged

_For any_ component rendering where `data-theme="light"` is active, the fixed component SHALL produce the same visual appearance as the original component, preserving all existing light-mode backgrounds, text colors, and layout.

**Validates: Requirements 3.1, 3.2, 3.3, 3.5**

Property 3: Bug Condition — Desktop theme toggle available

_For any_ viewport width ≥ 1024px, the Sidebar SHALL render a visible, functional theme toggle button that switches between light and dark mode.

**Validates: Requirements 2.6**

Property 4: Preservation — Mobile theme toggle unchanged

_For any_ viewport width < 1024px, the Topbar SHALL continue to render the theme toggle button exactly as before, and the Sidebar SHALL remain hidden.

**Validates: Requirements 3.4, 3.6**

## Fix Implementation

### Changes Required

Assuming our root cause analysis is correct:

**File**: `src/styles.css`

**Specific Changes**:
1. **Add theme-aware CSS variables**: Define `--highlight-bg` and `--highlight-text` in both light and dark theme blocks. Light: `--highlight-bg: var(--court-50)`, `--highlight-text: var(--court-700)`. Dark: `--highlight-bg: oklch(0.62 0.18 145 / 0.12)`, `--highlight-text: var(--court-300)`.
2. **Add `.notification-unread` class**: Background uses `var(--highlight-bg)`, with dark override.
3. **Add `.highlight-row` class**: Background uses `var(--highlight-bg)`, for table row highlighting.
4. **Add `.team-panel` class**: Background and label color use theme-aware variables, with dark override.
5. **Add `.team-panel-label` class**: Color uses `var(--highlight-text)` for the "BẠN" label and "Đội của bạn" heading.

**File**: `src/pages/DashboardPage.tsx`

**Function**: Notification rendering in `DashboardPage`

**Specific Changes**:
1. **Replace inline background**: Change `background: n.unread ? 'var(--court-50)' : 'var(--surface-2)'` to use the `.notification-unread` CSS class when `n.unread` is true.

**File**: `src/pages/LeaderboardPage.tsx`

**Function**: Table row rendering and podium rendering

**Specific Changes**:
1. **Replace inline row highlight**: Change `style={isMe ? { background: 'var(--court-50)' } : {}}` to apply the `.highlight-row` CSS class when `isMe` is true.
2. **Replace podium rank color**: Change inline `color: podium.color` to use CSS classes or theme-aware variables so podium rank numbers have adequate contrast in dark mode.

**File**: `src/pages/RecordMatchPage.tsx`

**Function**: Team panel rendering

**Specific Changes**:
1. **Replace inline team panel background**: Change `background: 'var(--court-50)'` to use the `.team-panel` CSS class.
2. **Replace inline label color**: Change `color: 'var(--court-700)'` on the "Đội của bạn" label and "BẠN" span to use the `.team-panel-label` CSS class.

**File**: `src/components/Sidebar.tsx`

**Specific Changes**:
1. **Accept new props**: Add `dark: boolean` and `onToggleTheme: () => void` props to the `Sidebar` component.
2. **Add theme toggle button**: Insert a toggle button (using the existing `.theme-toggle` CSS class and `Icon` component with `sun`/`moon` icon) above the logout button in the sidebar.

**File**: `src/App.tsx`

**Function**: `Layout` component

**Specific Changes**:
1. **Pass props to Sidebar**: Pass `dark` and `onToggleTheme={toggleTheme}` to the `<Sidebar />` component.

## Testing Strategy

### Validation Approach

The testing strategy follows a two-phase approach: first, surface counterexamples that demonstrate the bug on unfixed code, then verify the fix works correctly and preserves existing behavior.

### Exploratory Bug Condition Checking

**Goal**: Surface counterexamples that demonstrate the bug BEFORE implementing the fix. Confirm or refute the root cause analysis. If we refute, we will need to re-hypothesize.

**Test Plan**: Write tests that render each affected component with `data-theme="dark"` set on the document element, then inspect the computed/applied styles of the buggy elements. Run these tests on the UNFIXED code to observe failures and understand the root cause.

**Test Cases**:
1. **Dashboard Unread Notification Test**: Render DashboardPage in dark mode, find unread notification elements, assert their background is NOT `var(--court-50)` (will fail on unfixed code)
2. **Leaderboard Current User Row Test**: Render LeaderboardPage in dark mode with a logged-in user, find the highlighted row, assert its background is NOT `var(--court-50)` (will fail on unfixed code)
3. **RecordMatch Team Panel Test**: Render RecordMatchPage in dark mode, find the team panel, assert its background is NOT `var(--court-50)` and label color is NOT `var(--court-700)` (will fail on unfixed code)
4. **Sidebar Theme Toggle Test**: Render Sidebar at desktop viewport, assert a theme toggle button exists (will fail on unfixed code)

**Expected Counterexamples**:
- Inline styles contain `var(--court-50)` and `var(--court-700)` regardless of theme
- Sidebar renders no theme toggle button at any viewport
- Possible causes: inline style specificity, missing dark-mode variable overrides, missing Sidebar props

### Fix Checking

**Goal**: Verify that for all inputs where the bug condition holds, the fixed function produces the expected behavior.

**Pseudocode:**
```
FOR ALL input WHERE isBugCondition(input) DO
  result := renderComponent_fixed(input)
  IF input.theme == "dark" THEN
    ASSERT NOT containsInlineStyle(result, "--court-50")
    ASSERT NOT containsInlineStyle(result, "--court-700")
    ASSERT usesThemeAwareClass(result) OR usesThemeAwareVariable(result)
  END IF
  IF input.viewport >= 1024 THEN
    ASSERT sidebarContainsThemeToggle(result)
  END IF
END FOR
```

### Preservation Checking

**Goal**: Verify that for all inputs where the bug condition does NOT hold, the fixed function produces the same result as the original function.

**Pseudocode:**
```
FOR ALL input WHERE NOT isBugCondition(input) DO
  ASSERT renderComponent_original(input) = renderComponent_fixed(input)
END FOR
```

**Testing Approach**: Property-based testing is recommended for preservation checking because:
- It generates many test cases automatically across the input domain (different notification states, different user positions in leaderboard, different match configurations)
- It catches edge cases that manual unit tests might miss (e.g., empty leaderboard, no notifications)
- It provides strong guarantees that behavior is unchanged for all non-buggy inputs

**Test Plan**: Observe behavior on UNFIXED code first for light-mode rendering and non-affected pages, then write property-based tests capturing that behavior.

**Test Cases**:
1. **Light Mode Notification Preservation**: Verify that in light mode, unread notifications still render with the same green-tinted background as before
2. **Light Mode Leaderboard Preservation**: Verify that in light mode, the current user's row still has the same highlight background
3. **Light Mode RecordMatch Preservation**: Verify that in light mode, the team panel still renders with the same background and label colors
4. **Mobile Topbar Preservation**: Verify that on mobile viewports, the Topbar still shows the theme toggle and the Sidebar remains hidden
5. **Unaffected Pages Preservation**: Verify that ProfilePage, FinancePage, ReportPage render identically before and after the fix

### Unit Tests

- Test that `.notification-unread` class is applied to unread notifications in DashboardPage
- Test that `.highlight-row` class is applied to the current user's row in LeaderboardPage
- Test that `.team-panel` and `.team-panel-label` classes are applied in RecordMatchPage
- Test that Sidebar renders a theme toggle button when `dark` and `onToggleTheme` props are provided
- Test that clicking the Sidebar theme toggle calls `onToggleTheme`
- Test edge cases: no notifications, empty leaderboard, user not in leaderboard

### Property-Based Tests

- Generate random notification lists (varying unread/read states) and verify correct class application in both themes
- Generate random leaderboard entries with random user positions and verify highlight class is applied only to the current user's row
- Generate random theme states (light/dark) and verify that light mode always produces the original appearance
- Generate random viewport widths and verify theme toggle availability matches the expected behavior

### Integration Tests

- Test full dark mode flow: toggle theme via Sidebar on desktop, verify all affected components update
- Test full dark mode flow: toggle theme via Topbar on mobile, verify all affected components update
- Test theme persistence: toggle to dark, reload, verify theme is restored from localStorage
- Test that switching between pages in dark mode shows correct styling on each page
