# Design Document: Match YouTube Video

## Overview

This feature allows club admins to attach YouTube video links to match records, and all club members to watch embedded match replays directly within the match history page. The implementation adds a `youtube_url` column to the `matches` table, a URL validation/normalization utility, an inline editing UI for admins, and an embedded YouTube player component for all users.

### Key Design Decisions

- **Normalized storage**: YouTube URLs are validated and normalized to the embed format (`https://www.youtube.com/embed/{video_id}`) before storage. This simplifies rendering and avoids re-parsing at display time.
- **Inline editing**: The YouTube URL edit form appears inline within the match history table row rather than a separate modal, keeping the interaction lightweight and contextual.
- **Inline embed**: The YouTube player expands below the match row when activated, avoiding modal overlays that would obscure the match context.
- **Client-side validation**: URL validation happens in the browser before submission, providing instant feedback. The RLS policy provides server-side authorization.
- **Single migration**: One new migration adds the `youtube_url` column and updates the RLS policy to allow admin-only updates to this column.

## Architecture

```mermaid
graph TD
    subgraph "React Components"
        HP[HistoryPage]
        HP --> MR[Match Row]
        MR --> YTIcon[YouTube Icon Button]
        MR --> YTEdit[YouTubeUrlForm - Admin only]
        MR --> YTEmbed[YouTubeEmbed Component]
    end

    subgraph "Service Layer"
        MS[matches.ts - updateMatchYoutubeUrl]
    end

    subgraph "Utilities"
        YTV[youtubeUrl.ts - validate & extract]
    end

    subgraph "Database"
        MT[(matches table - youtube_url column)]
        RLS[RLS Policy - admin update only]
    end

    YTEdit --> YTV
    YTEdit --> MS
    MS --> MT
    MT --> RLS
    YTIcon --> YTEmbed
    YTEmbed --> YTV
```

### Data Flow

1. **Read path**: `getAllClubMatches` already fetches match rows — the new `youtube_url` column is included automatically via the `SELECT` query. The `MatchWithPlayers` type is extended to include `youtube_url`.
2. **Write path**: Admin clicks edit icon → inline form appears → enters/clears URL → client validates → calls `updateMatchYoutubeUrl(matchId, url)` → Supabase updates the row (RLS enforces admin-only) → UI updates optimistically.
3. **Display path**: If `youtube_url` is non-null, a YouTube icon button renders. Clicking it expands an iframe embed below the row.

## Components and Interfaces

### Component Hierarchy

```
HistoryPage
├── Match Table
│   └── Match Row (for each match)
│       ├── [existing columns: date, mode, teams, score, status]
│       ├── YouTubeIconButton (visible when youtube_url is set, for all users)
│       ├── YouTubeEditButton (visible for admins only)
│       ├── YouTubeUrlForm (inline, shown when admin clicks edit)
│       │   ├── Input field (pre-filled with current URL)
│       │   ├── Submit button (with loading state)
│       │   └── Cancel button
│       └── YouTubeEmbed (expanded below row when user clicks icon)
│           ├── iframe (16:9 aspect ratio)
│           └── Close button
```

### Component Interfaces

```typescript
// YouTube URL Form — inline edit for admins
interface YouTubeUrlFormProps {
  matchId: string
  currentUrl: string | null
  onSave: (matchId: string, url: string | null) => Promise<void>
  onCancel: () => void
}

// YouTube Embed — iframe player
interface YouTubeEmbedProps {
  youtubeUrl: string  // normalized embed URL
  onClose: () => void
}

// YouTube Icon Button — triggers embed display
interface YouTubeIconButtonProps {
  onClick: () => void
  label?: string  // accessible label, default "Xem video trận đấu"
}
```

### Service Function

```typescript
// Added to src/services/matches.ts

/**
 * Update the youtube_url for a match. Admin-only (enforced by RLS).
 * Pass null to clear the URL.
 */
export async function updateMatchYoutubeUrl(
  matchId: string,
  youtubeUrl: string | null
): Promise<void> {
  const { error } = await supabase
    .from('matches')
    .update({ youtube_url: youtubeUrl })
    .eq('id', matchId)

  if (error) throw error
}
```

### Utility Module

```typescript
// src/utils/youtubeUrl.ts

export interface YouTubeValidationResult {
  valid: boolean
  videoId: string | null
  embedUrl: string | null
  error: string | null
}

/**
 * Validates a YouTube URL and extracts the video ID.
 * Accepts:
 *   - https://www.youtube.com/watch?v={id}
 *   - https://youtu.be/{id}
 *   - https://www.youtube.com/embed/{id}
 * Video ID is 11 chars: [A-Za-z0-9_-]
 * 
 * Returns normalized embed URL or error.
 * Empty/whitespace input is treated as "clear" (valid, null videoId).
 */
export function validateYoutubeUrl(url: string): YouTubeValidationResult

/**
 * Extracts video ID from a stored embed URL.
 * Returns null if the URL is invalid or null.
 */
export function extractVideoId(embedUrl: string | null): string | null
```

### MatchWithPlayers Type Extension

```typescript
// In src/services/matches.ts — extend existing interface
export interface MatchWithPlayers {
  // ... existing fields
  youtube_url: string | null  // NEW: normalized embed URL or null
}
```

### Icon Addition

A new `'youtube'` icon name is added to the `Icon.tsx` component for the YouTube play button indicator.

## Data Models

### Database Migration (020_match_youtube_url.sql)

```sql
-- Add youtube_url column to matches table
ALTER TABLE public.matches
    ADD COLUMN youtube_url TEXT;

-- No NOT NULL constraint — URL is optional
-- No index needed — we never query by youtube_url
```

The existing RLS policy from migration 018 already allows club admins to update matches:

```sql
-- Already exists:
CREATE POLICY "Club admins can update matches" ON public.matches FOR UPDATE TO authenticated
  USING (public.is_club_admin(club_id)) WITH CHECK (public.is_club_admin(club_id));
```

This policy already restricts UPDATE to club admins, which satisfies Requirement 6. No additional RLS changes are needed — the existing policy covers the new column.

### Database Types Update

```typescript
// In src/lib/database.types.ts — matches table
matches: {
  Row: {
    // ... existing fields
    youtube_url: string | null  // NEW
  }
  Insert: {
    // ... existing fields
    youtube_url?: string | null  // NEW
  }
  Update: {
    // ... existing fields
    youtube_url?: string | null  // NEW
  }
}
```

### YouTube URL Validation Rules

| Pattern | Example | Video ID Extraction |
|---------|---------|-------------------|
| `youtube.com/watch?v={id}` | `https://www.youtube.com/watch?v=dQw4w9WgXcQ` | Query param `v` |
| `youtu.be/{id}` | `https://youtu.be/dQw4w9WgXcQ` | Path segment after `/` |
| `youtube.com/embed/{id}` | `https://www.youtube.com/embed/dQw4w9WgXcQ` | Path segment after `/embed/` |

**Video ID format**: Exactly 11 characters matching `[A-Za-z0-9_-]{11}`

**Normalization**: All accepted formats are converted to `https://www.youtube.com/embed/{video_id}` for storage.

**Edge cases**:
- URLs with extra query params (e.g., `?v=xxx&t=120`) — extract `v` param, ignore rest
- URLs with `www.` or without — both accepted
- `http://` vs `https://` — both accepted, stored as `https://`
- Trailing slashes — stripped before extraction
- Empty/whitespace-only input — treated as "clear URL" (valid, stores null)



## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: URL normalization round-trip

*For any* valid YouTube video ID (11 characters from `[A-Za-z0-9_-]`), and *for any* of the three accepted URL formats (`youtube.com/watch?v={id}`, `youtu.be/{id}`, `youtube.com/embed/{id}`), and *for any* amount of leading/trailing whitespace added to the URL, calling `validateYoutubeUrl` SHALL return `valid: true` with `embedUrl` equal to `https://www.youtube.com/embed/{id}` and `videoId` equal to the original video ID.

**Validates: Requirements 2.1, 2.4, 2.5**

### Property 2: Invalid URL rejection

*For any* string that does not match any of the accepted YouTube URL patterns (i.e., does not contain a recognizable YouTube domain with a valid 11-character video ID), calling `validateYoutubeUrl` SHALL return `valid: false` with `error` equal to `"Link YouTube không hợp lệ"` and `videoId` equal to `null`.

**Validates: Requirements 1.5, 2.2**

### Property 3: Empty and whitespace-only acceptance

*For any* string composed entirely of whitespace characters (including the empty string), calling `validateYoutubeUrl` SHALL return `valid: true` with `videoId: null`, `embedUrl: null`, and `error: null`.

**Validates: Requirements 2.3**

## Error Handling

| Scenario | Handling |
|----------|----------|
| Invalid YouTube URL submitted | Client-side validation rejects with "Link YouTube không hợp lệ" before API call |
| Network error during save | Display "Không thể lưu link YouTube. Vui lòng thử lại." and preserve input |
| RLS rejects non-admin update | Supabase returns permission error → display generic error message |
| Match not found (deleted between load and save) | Supabase returns error → display error message |
| Stored embed URL is malformed (data corruption) | `extractVideoId` returns null → YouTubeEmbed does not render iframe, shows error indication |
| YouTube iframe fails to load (network/blocked) | Browser handles natively — no custom error handling needed |

Error messages follow the existing Vietnamese localization pattern. The error handler in `src/lib/error-handler.ts` can be extended if needed, but for this feature, errors are handled locally in the form component.

## Testing Strategy

### Property-Based Tests (fast-check)

This feature is well-suited for property-based testing because the YouTube URL validator is a pure function with clear input/output behavior, a large input space (all possible strings), and universal properties that should hold across all inputs.

**Configuration:**
- Library: `fast-check` (already in project dependencies)
- Minimum 100 iterations per property test
- Test file: `src/__tests__/properties/youtube-url-validation.test.ts`
- Tag format: `Feature: match-youtube-video, Property {N}: {title}`

**Property tests to implement:**
1. URL normalization round-trip (Property 1)
2. Invalid URL rejection (Property 2)
3. Empty/whitespace acceptance (Property 3)

### Unit Tests

Unit tests complement property tests for specific examples and UI behavior:

**Utility tests** (`src/__tests__/unit/youtubeUrl.test.ts`):
- Specific real-world YouTube URLs (with timestamps, playlists, extra params)
- URLs with `http://` vs `https://`
- URLs with/without `www.`
- Video IDs with hyphens and underscores
- `extractVideoId` with valid and invalid embed URLs

**Component tests** (`src/__tests__/unit/YouTubeEmbed.test.tsx`):
- Renders iframe with correct src, title, loading, allow, referrerpolicy attributes
- Close button removes iframe from DOM
- Does not render iframe when video ID extraction fails
- 16:9 aspect ratio container is present

**HistoryPage integration** (`src/__tests__/unit/HistoryPage.test.tsx`):
- Admin sees edit button, member does not
- Edit form appears on click with pre-filled URL
- Cancel discards changes
- Success message appears after save
- Error message appears on failure
- YouTube icon appears only for matches with video URL
- Keyboard activation (Enter/Space) works on YouTube icon

### Integration Tests

- RLS policy enforcement: admin can update `youtube_url`, member cannot
- Full save flow: validate → normalize → store → read back
