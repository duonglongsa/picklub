export const TIERS = {
  bronze:   { label: 'Bronze',   className: 'tier-bronze',   min: 0,    max: 1199 },
  silver:   { label: 'Silver',   className: 'tier-silver',   min: 1200, max: 1399 },
  gold:     { label: 'Gold',     className: 'tier-gold',     min: 1400, max: 1599 },
  platinum: { label: 'Platinum', className: 'tier-platinum', min: 1600, max: 1799 },
  diamond:  { label: 'Diamond',  className: 'tier-diamond',  min: 1800, max: Infinity },
} as const

export type TierKey = keyof typeof TIERS

export function getTierForElo(elo: number): typeof TIERS[TierKey] {
  if (elo >= 1800) return TIERS.diamond
  if (elo >= 1600) return TIERS.platinum
  if (elo >= 1400) return TIERS.gold
  if (elo >= 1200) return TIERS.silver
  return TIERS.bronze
}
