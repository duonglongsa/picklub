import { useEffect } from 'react'
import { Icon } from './Icon'
import { extractVideoId } from '../utils/youtubeUrl'

export interface YouTubeEmbedProps {
  youtubeUrl: string
  onClose: () => void
}

export function YouTubeEmbed({ youtubeUrl, onClose }: YouTubeEmbedProps) {
  const videoId = extractVideoId(youtubeUrl)

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  // Prevent body scroll while modal is open
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [])

  if (!videoId) {
    return (
      <div className="youtube-modal-overlay" onClick={onClose}>
        <div className="youtube-modal" onClick={(e) => e.stopPropagation()}>
          <div className="youtube-modal__header">
            <span className="youtube-modal__title">Video trận đấu</span>
            <button
              className="youtube-modal__close"
              onClick={onClose}
              aria-label="Đóng video"
            >
              <Icon name="x" size={20} />
            </button>
          </div>
          <div className="youtube-modal__error">
            Video không khả dụng
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="youtube-modal-overlay" onClick={onClose}>
      <div className="youtube-modal" onClick={(e) => e.stopPropagation()}>
        <div className="youtube-modal__header">
          <span className="youtube-modal__title">Video trận đấu</span>
          <button
            className="youtube-modal__close"
            onClick={onClose}
            aria-label="Đóng video"
          >
            <Icon name="x" size={20} />
          </button>
        </div>
        <div className="youtube-modal__container">
          <iframe
            src={`https://www.youtube.com/embed/${videoId}`}
            title="Video trận đấu"
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </div>
      </div>
    </div>
  )
}
