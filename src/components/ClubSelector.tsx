import { useState, useRef, useEffect } from 'react'
import { useClub } from '../contexts/ClubContext'
import { Icon } from './Icon'

/**
 * Custom dropdown cho phép chuyển đổi giữa các câu lạc bộ.
 * Styled theo theme của app (không dùng native select).
 */
export function ClubSelector() {
  const { clubs, activeClub, setActiveClub } = useClub()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  // Close on outside click
  useEffect(() => {
    if (!open) return
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open])

  // Close on Escape
  useEffect(() => {
    if (!open) return
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [open])

  if (clubs.length === 0) {
    return null
  }

  return (
    <div className="club-selector" ref={ref}>
      <button
        className="club-selector__trigger"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label="Chọn câu lạc bộ"
        type="button"
      >
        <span className="club-selector__name">
          {activeClub?.club.name ?? 'Chọn CLB'}
        </span>
        <Icon name="chevron-down" size={14} />
      </button>

      {open && (
        <div className="club-selector__dropdown" role="listbox">
          {clubs.map((item) => {
            const isActive = item.club.id === activeClub?.club.id
            return (
              <button
                key={item.club.id}
                className={`club-selector__item${isActive ? ' active' : ''}`}
                role="option"
                aria-selected={isActive}
                onClick={() => {
                  setActiveClub(item.club.id)
                  setOpen(false)
                }}
                type="button"
              >
                <span className="club-selector__item-name">{item.club.name}</span>
                {isActive && <Icon name="check" size={14} />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
