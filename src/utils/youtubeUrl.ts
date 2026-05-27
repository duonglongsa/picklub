export interface YouTubeValidationResult {
  valid: boolean
  videoId: string | null
  embedUrl: string | null
  error: string | null
}

const VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/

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
export function validateYoutubeUrl(url: string): YouTubeValidationResult {
  const trimmed = url.trim()

  // Empty/whitespace-only input is treated as "clear URL"
  if (trimmed === '') {
    return { valid: true, videoId: null, embedUrl: null, error: null }
  }

  const videoId = extractVideoIdFromUrl(trimmed)

  if (videoId && VIDEO_ID_REGEX.test(videoId)) {
    return {
      valid: true,
      videoId,
      embedUrl: `https://www.youtube.com/embed/${videoId}`,
      error: null,
    }
  }

  return {
    valid: false,
    videoId: null,
    embedUrl: null,
    error: 'Link YouTube không hợp lệ',
  }
}

/**
 * Extracts video ID from a stored embed URL.
 * Returns null if the URL is invalid or null.
 */
export function extractVideoId(embedUrl: string | null): string | null {
  if (!embedUrl) return null

  const match = embedUrl.match(
    /^https:\/\/www\.youtube\.com\/embed\/([A-Za-z0-9_-]{11})$/
  )
  return match ? match[1] : null
}

/**
 * Internal helper: attempts to extract a video ID from any accepted YouTube URL format.
 */
function extractVideoIdFromUrl(url: string): string | null {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return null
  }

  // Only accept http and https protocols
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null
  }

  const hostname = parsed.hostname.replace(/^www\./, '')

  // Pattern: youtube.com/watch?v={id}
  if (hostname === 'youtube.com' && parsed.pathname === '/watch') {
    const videoId = parsed.searchParams.get('v')
    return videoId || null
  }

  // Pattern: youtube.com/embed/{id}
  if (hostname === 'youtube.com' && parsed.pathname.startsWith('/embed/')) {
    const pathSegment = parsed.pathname.replace(/\/+$/, '').split('/')[2]
    return pathSegment || null
  }

  // Pattern: youtu.be/{id}
  if (hostname === 'youtu.be') {
    const pathSegment = parsed.pathname.replace(/\/+$/, '').split('/')[1]
    return pathSegment || null
  }

  return null
}
