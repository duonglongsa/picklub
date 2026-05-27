# Requirements Document

## Introduction

Tính năng cho phép thành viên câu lạc bộ thêm và cập nhật link video YouTube cho từng trận đấu. Video được nhúng trực tiếp trên giao diện web để người dùng có thể xem lại trận đấu mà không cần rời khỏi ứng dụng.

## Glossary

- **Match_YouTube_Service**: Module xử lý logic lưu trữ và truy xuất link YouTube cho trận đấu
- **YouTube_Embed_Component**: Component hiển thị trình phát video YouTube nhúng trên giao diện web
- **YouTube_URL_Validator**: Module kiểm tra tính hợp lệ của URL YouTube được nhập vào
- **Match_History_UI**: Giao diện trang lịch sử trận đấu hiển thị danh sách các trận đã chơi
- **Admin**: Người dùng có vai trò ADMIN trong hệ thống
- **Member**: Người dùng có vai trò MEMBER trong hệ thống

## Requirements

### Requirement 1: Lưu trữ link YouTube cho trận đấu

**User Story:** As an Admin, I want to add a YouTube video link to a match record, so that club members can watch the match replay.

#### Acceptance Criteria

1. THE matches database table SHALL include a `youtube_url` column of type TEXT that accepts NULL values
2. WHEN an Admin submits a YouTube URL for a match, THE Match_YouTube_Service SHALL validate that the URL matches a recognized YouTube format (containing "youtube.com/watch" or "youtu.be/") and store the URL in the `youtube_url` column of the corresponding match record
3. WHEN an Admin submits an updated YouTube URL for a match that already has a URL, THE Match_YouTube_Service SHALL replace the existing URL with the new URL
4. WHEN an Admin clears the YouTube URL field and submits, THE Match_YouTube_Service SHALL set the `youtube_url` value to NULL for the corresponding match record
5. IF an Admin submits a URL that does not match a recognized YouTube format, THEN THE Match_YouTube_Service SHALL reject the submission and return an error message indicating the URL is not a valid YouTube link
6. IF an Admin submits a YouTube URL for a match ID that does not exist, THEN THE Match_YouTube_Service SHALL return an error message indicating the match was not found

### Requirement 2: Validate YouTube URL

**User Story:** As an Admin, I want the system to validate YouTube URLs before saving, so that only valid YouTube links are stored.

#### Acceptance Criteria

1. WHEN a URL is submitted, THE YouTube_URL_Validator SHALL accept URLs matching the patterns: `https://www.youtube.com/watch?v={video_id}`, `https://youtu.be/{video_id}`, and `https://www.youtube.com/embed/{video_id}` where `{video_id}` is an alphanumeric string of 11 characters (including hyphens and underscores)
2. WHEN a URL does not match any accepted YouTube URL pattern, THE YouTube_URL_Validator SHALL display an error message "Link YouTube không hợp lệ" and prevent form submission
3. WHEN the YouTube URL field is empty or contains only whitespace, THE YouTube_URL_Validator SHALL accept the submission without error (URL is optional)
4. THE YouTube_URL_Validator SHALL extract the video ID from any accepted URL format and store the normalized embed URL in the format `https://www.youtube.com/embed/{video_id}`
5. WHEN a URL is submitted, THE YouTube_URL_Validator SHALL trim leading and trailing whitespace before validation

### Requirement 3: Giao diện cập nhật link YouTube

**User Story:** As an Admin, I want a UI to add or edit the YouTube link for a match, so that I can manage video links easily.

#### Acceptance Criteria

1. WHEN an Admin views a match in the match history, THE Match_History_UI SHALL display an edit button (icon) next to each match row to add or update the YouTube URL
2. WHEN an Admin clicks the edit YouTube URL button, THE Match_History_UI SHALL display an input field pre-filled with the current YouTube URL (or empty if none exists) and a cancel button to dismiss the form without saving
3. WHEN an Admin submits a valid YouTube URL via the form, THE Match_History_UI SHALL save the URL and display a success message "Đã cập nhật link YouTube" for at least 3 seconds
4. WHEN an Admin submits the form with an empty URL field, THE Match_History_UI SHALL clear the stored YouTube URL for that match and display the success message
5. IF the save operation fails, THEN THE Match_History_UI SHALL display an error message "Không thể lưu link YouTube. Vui lòng thử lại." and preserve the entered URL in the input field
6. WHILE the save operation is in progress, THE Match_History_UI SHALL disable the submit button and show a loading indicator until the operation completes or fails
7. WHEN an Admin clicks the cancel button, THE Match_History_UI SHALL hide the input field and discard any unsaved changes to the YouTube URL

### Requirement 4: Hiển thị link YouTube trong lịch sử trận đấu

**User Story:** As a Member, I want to see which matches have YouTube videos available, so that I can quickly find match replays.

#### Acceptance Criteria

1. WHEN a match has a non-null `youtube_url`, THE Match_History_UI SHALL display a clickable YouTube icon button within the match row, with an accessible label "Xem video trận đấu"
2. WHEN a Member clicks the YouTube icon on a match row, THE Match_History_UI SHALL display the YouTube_Embed_Component for that match video inline below the match row or in a modal overlay
3. WHEN a match does not have a `youtube_url`, THE Match_History_UI SHALL not render any YouTube icon or placeholder for that match row
4. WHEN a Member activates the YouTube icon via keyboard (Enter or Space key), THE Match_History_UI SHALL trigger the same embedded player display as a click interaction

### Requirement 5: Nhúng trình phát YouTube trên web

**User Story:** As a Member, I want to watch match videos directly on the web page, so that I do not need to leave the app to view replays.

#### Acceptance Criteria

1. WHEN a Member activates the YouTube player for a match, THE YouTube_Embed_Component SHALL render an iframe with the src attribute set to `https://www.youtube.com/embed/{video_id}` where `{video_id}` is extracted from the stored YouTube URL
2. THE YouTube_Embed_Component SHALL render the iframe at 100% width of its parent container with a 16:9 aspect ratio maintained via CSS, with a minimum width of 280px
3. THE YouTube_Embed_Component SHALL include the `title` attribute on the iframe for accessibility with the value "Video trận đấu"
4. WHEN a Member clicks a close button on the embedded player, THE YouTube_Embed_Component SHALL remove the iframe from the DOM and restore the match row to its default display state
5. THE YouTube_Embed_Component SHALL load the iframe with `loading="lazy"` attribute to avoid impacting initial page load performance
6. THE YouTube_Embed_Component SHALL include the iframe attribute `allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"` and set `referrerpolicy="strict-origin-when-cross-origin"` to enable standard YouTube player controls securely
7. IF the stored YouTube URL does not contain a valid extractable video ID, THEN THE YouTube_Embed_Component SHALL not render the iframe and SHALL display an error indication that the video is unavailable

### Requirement 6: Phân quyền truy cập

**User Story:** As an Admin, I want only admins to be able to add or edit YouTube links, so that video links are managed by authorized users only.

#### Acceptance Criteria

1. THE Match_YouTube_Service SHALL enforce an RLS policy on the matches table that permits UPDATE of the `youtube_url` column only when the requesting user has ADMIN role in their profile
2. THE Match_YouTube_Service SHALL allow all authenticated users to read the `youtube_url` column via the existing SELECT policy on the matches table
3. THE Match_YouTube_Service RLS policy SHALL restrict non-admin UPDATE operations to only the `youtube_url` column, preventing modification of other match record fields (scores, players, match result)
4. WHILE a user has MEMBER role, THE Match_History_UI SHALL not render the edit YouTube URL button in the DOM
5. IF a non-admin user attempts to update the `youtube_url` via direct API call, THEN THE Match_YouTube_Service SHALL reject the request and return an error response indicating insufficient permissions without modifying the match record
