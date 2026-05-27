import { useState, useRef } from 'react'
import { validateYoutubeUrl } from '../utils/youtubeUrl'

// ============ Types ============

interface YouTubeUrlFormProps {
  matchId: string
  currentUrl: string | null
  onSave: (matchId: string, url: string | null) => Promise<void>
  onCancel: () => void
}

// ============ Component ============

export function YouTubeUrlForm({ matchId, currentUrl, onSave, onCancel }: YouTubeUrlFormProps) {
  const [url, setUrl] = useState(currentUrl ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const successTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    // Clear previous messages
    setError(null)
    setSuccessMessage(null)

    // Validate
    const result = validateYoutubeUrl(url)
    if (!result.valid) {
      setError(result.error)
      return
    }

    // Determine value to save: null if cleared, embedUrl if valid URL
    const urlToSave = result.embedUrl

    setSaving(true)
    try {
      await onSave(matchId, urlToSave)

      // Show success message for at least 3 seconds
      setSuccessMessage('Đã cập nhật link YouTube')
      if (successTimeoutRef.current) {
        clearTimeout(successTimeoutRef.current)
      }
      successTimeoutRef.current = setTimeout(() => {
        setSuccessMessage(null)
      }, 3000)
    } catch {
      setError('Không thể lưu link YouTube. Vui lòng thử lại.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="yt-url-form" onSubmit={handleSubmit}>
      <div className="yt-url-form-row">
        <input
          className="input yt-url-input"
          type="text"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value)
            if (error) setError(null)
          }}
          placeholder="https://www.youtube.com/watch?v=..."
          disabled={saving}
          aria-label="YouTube URL"
          aria-invalid={!!error}
        />
        <button
          type="submit"
          className="btn primary sm"
          disabled={saving}
        >
          {saving ? 'Đang lưu...' : 'Lưu'}
        </button>
        <button
          type="button"
          className="btn sm"
          onClick={onCancel}
          disabled={saving}
        >
          Hủy
        </button>
      </div>

      {error && (
        <div className="yt-url-form-error" role="alert">
          {error}
        </div>
      )}

      {successMessage && (
        <div className="yt-url-form-success" role="status">
          {successMessage}
        </div>
      )}
    </form>
  )
}
