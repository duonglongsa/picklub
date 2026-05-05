import { getTierForElo } from '../utils/tiers'

export interface TierBadgeProps {
  elo: number
}

export function TierBadge({ elo }: TierBadgeProps) {
  const tier = getTierForElo(elo)

  return (
    <span className={`tier-badge ${tier.className}`}>
      <span className="dot" />
      {tier.label}
    </span>
  )
}
