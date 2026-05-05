export interface PlayerChipProps {
  name: string
  /** Short label for the avatar (e.g. initials) */
  avatarText: string
  size?: 'sm' | 'md' | 'lg'
}

export function PlayerChip({ name, avatarText, size = 'sm' }: PlayerChipProps) {
  return (
    <span className="player-chip">
      <span className={`avatar ${size}`}>{avatarText}</span>
      <span>{name}</span>
    </span>
  )
}
