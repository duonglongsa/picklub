# Implementation Plan: Match YouTube Video

## Overview

This implementation adds YouTube video linking to match records. Admins can attach/edit YouTube URLs on matches, and all members can watch embedded replays inline on the match history page. The plan covers: database migration, utility module, service function, UI components, and integration into HistoryPage.

## Tasks

- [x] 1. Database migration and type updates
  - [x] 1.1 Create migration `020_match_youtube_url.sql`
    - Add `youtube_url TEXT` column to `public.matches` table
    - No NOT NULL constraint (URL is optional)
    - No additional RLS policy needed — existing admin update policy covers the new column
    - _Requirements: 1.1, 6.1, 6.2_

  - [x] 1.2 Update `src/lib/database.types.ts` with `youtube_url` field
    - Add `youtube_url: string | null` to matches Row type
    - Add `youtube_url?: string | null` to matches Insert type
    - Add `youtube_url?: string | null` to matches Update type
    - _Requirements: 1.1_

- [x] 2. YouTube URL validation utility
  - [x] 2.1 Create `src/utils/youtubeUrl.ts`
    - Implement `validateYoutubeUrl(url: string): YouTubeValidationResult` function
    - Implement `extractVideoId(embedUrl: string | null): string | null` function
    - Accept patterns: `youtube.com/watch?v={id}`, `youtu.be/{id}`, `youtube.com/embed/{id}`
    - Video ID: exactly 11 chars `[A-Za-z0-9_-]`
    - Normalize to `https://www.youtube.com/embed/{video_id}`
    - Trim whitespace before validation
    - Empty/whitespace-only input returns valid with null videoId/embedUrl
    - Invalid URLs return `valid: false` with error `"Link YouTube không hợp lệ"`
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_

  - [ ]* 2.2 Write property test: URL normalization round-trip
    - **Property 1: URL normalization round-trip**
    - **Validates: Requirements 2.1, 2.4, 2.5**
    - Test file: `src/__tests__/properties/youtube-url-validation.test.ts`
    - For any valid 11-char video ID and any accepted URL format, `validateYoutubeUrl` returns valid with correct embedUrl and videoId

  - [ ]* 2.3 Write property test: Invalid URL rejection
    - **Property 2: Invalid URL rejection**
    - **Validates: Requirements 1.5, 2.2**
    - For any string not matching accepted YouTube patterns, `validateYoutubeUrl` returns `valid: false` with error message

  - [ ]* 2.4 Write property test: Empty and whitespace-only acceptance
    - **Property 3: Empty and whitespace-only acceptance**
    - **Validates: Requirements 2.3**
    - For any whitespace-only string (including empty), `validateYoutubeUrl` returns valid with null videoId, embedUrl, and error

  - [ ]* 2.5 Write unit tests for `youtubeUrl.ts`
    - Test file: `src/__tests__/unit/youtubeUrl.test.ts`
    - Test specific real-world URLs (with timestamps, playlists, extra params)
    - Test `http://` vs `https://`, with/without `www.`
    - Test video IDs with hyphens and underscores
    - Test `extractVideoId` with valid and invalid embed URLs
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_

- [x] 3. Checkpoint - Ensure utility tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 4. Service layer and Icon update
  - [x] 4.1 Add `updateMatchYoutubeUrl` to `src/services/matches.ts`
    - Add service function that calls `supabase.from('matches').update({ youtube_url }).eq('id', matchId)`
    - Pass `null` to clear the URL
    - Throw on error
    - _Requirements: 1.2, 1.3, 1.4, 6.1_

  - [x] 4.2 Update `MatchWithPlayers` interface and `mapMatchRow` in `src/services/matches.ts`
    - Add `youtube_url: string | null` to `MatchWithPlayers` interface
    - Update `mapMatchRow` to include `youtube_url` from the row
    - Update all Supabase select queries to include `youtube_url` in the column list
    - _Requirements: 4.1, 4.3_

  - [x] 4.3 Add `'youtube'` icon to `src/components/Icon.tsx`
    - Add `'youtube'` to the `IconName` type union
    - Add SVG path for YouTube play icon in the switch statement
    - _Requirements: 4.1_

- [x] 5. UI Components
  - [x] 5.1 Create `YouTubeEmbed` component
    - Create component that renders an iframe with `src` set to the embed URL
    - 16:9 aspect ratio via CSS, 100% width, min-width 280px
    - Include `title="Video trận đấu"`, `loading="lazy"`
    - Include `allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"`
    - Include `referrerpolicy="strict-origin-when-cross-origin"`
    - Add close button that calls `onClose`
    - If `extractVideoId` returns null, show error indication instead of iframe
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7_

  - [x] 5.2 Create `YouTubeUrlForm` component
    - Inline form with input field pre-filled with current URL
    - Submit button with loading/disabled state during save
    - Cancel button to dismiss without saving
    - Client-side validation using `validateYoutubeUrl` before calling `onSave`
    - Display validation error inline
    - On success, show "Đã cập nhật link YouTube" message
    - On network error, show "Không thể lưu link YouTube. Vui lòng thử lại." and preserve input
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_

  - [ ]* 5.3 Write unit tests for `YouTubeEmbed` component
    - Test file: `src/__tests__/unit/YouTubeEmbed.test.tsx`
    - Renders iframe with correct src, title, loading, allow, referrerpolicy
    - Close button removes iframe
    - Does not render iframe when video ID extraction fails
    - 16:9 aspect ratio container is present
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7_

- [x] 6. Integrate into HistoryPage
  - [x] 6.1 Add YouTube icon button and embed toggle to match rows in `HistoryPage.tsx`
    - Show YouTube icon button when `match.youtube_url` is non-null (all users)
    - Accessible label "Xem video trận đấu"
    - Keyboard activation (Enter/Space) triggers embed display
    - Toggle `YouTubeEmbed` component below the match row on click
    - _Requirements: 4.1, 4.2, 4.3, 4.4_

  - [x] 6.2 Add admin edit button and inline `YouTubeUrlForm` to `HistoryPage.tsx`
    - Show edit button only when user role is ADMIN (check via ClubContext membership role)
    - Do NOT render edit button in DOM for non-admin users
    - On click, show `YouTubeUrlForm` inline in the match row
    - Wire `onSave` to call `updateMatchYoutubeUrl` with normalized URL
    - Update local state optimistically after successful save
    - _Requirements: 3.1, 3.2, 6.3, 6.4_

  - [ ]* 6.3 Write unit tests for HistoryPage YouTube integration
    - Test file: update `src/__tests__/unit/HistoryPage.test.tsx`
    - Admin sees edit button, member does not
    - Edit form appears on click with pre-filled URL
    - Cancel discards changes
    - YouTube icon appears only for matches with video URL
    - Keyboard activation works on YouTube icon
    - _Requirements: 3.1, 3.2, 3.7, 4.1, 4.3, 4.4, 6.4_

- [x] 7. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties from the design document
- Unit tests validate specific examples and edge cases
- The existing RLS policy already covers admin-only updates — no new policy migration needed
- The `youtube_url` column is included automatically in existing SELECT queries once added to the select string

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "2.1"] },
    { "id": 1, "tasks": ["2.2", "2.3", "2.4", "2.5", "4.1", "4.2", "4.3"] },
    { "id": 2, "tasks": ["5.1", "5.2"] },
    { "id": 3, "tasks": ["5.3", "6.1", "6.2"] },
    { "id": 4, "tasks": ["6.3"] }
  ]
}
```
