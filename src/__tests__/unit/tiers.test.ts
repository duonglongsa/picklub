import { describe, it, expect } from 'vitest'
import { TIERS, getTierForElo } from '../../utils/tiers'

describe('getTierForElo', () => {
  it('returns bronze for ELO 0', () => {
    expect(getTierForElo(0)).toBe(TIERS.bronze)
  })

  it('returns bronze for ELO 1199 (upper boundary)', () => {
    expect(getTierForElo(1199)).toBe(TIERS.bronze)
  })

  it('returns silver for ELO 1200 (lower boundary)', () => {
    expect(getTierForElo(1200)).toBe(TIERS.silver)
  })

  it('returns silver for ELO 1399 (upper boundary)', () => {
    expect(getTierForElo(1399)).toBe(TIERS.silver)
  })

  it('returns gold for ELO 1400 (lower boundary)', () => {
    expect(getTierForElo(1400)).toBe(TIERS.gold)
  })

  it('returns gold for ELO 1599 (upper boundary)', () => {
    expect(getTierForElo(1599)).toBe(TIERS.gold)
  })

  it('returns platinum for ELO 1600 (lower boundary)', () => {
    expect(getTierForElo(1600)).toBe(TIERS.platinum)
  })

  it('returns platinum for ELO 1799 (upper boundary)', () => {
    expect(getTierForElo(1799)).toBe(TIERS.platinum)
  })

  it('returns diamond for ELO 1800 (lower boundary)', () => {
    expect(getTierForElo(1800)).toBe(TIERS.diamond)
  })

  it('returns diamond for ELO 2500', () => {
    expect(getTierForElo(2500)).toBe(TIERS.diamond)
  })
})

describe('TIERS object', () => {
  it('has correct tier labels', () => {
    expect(TIERS.bronze.label).toBe('Bronze')
    expect(TIERS.silver.label).toBe('Silver')
    expect(TIERS.gold.label).toBe('Gold')
    expect(TIERS.platinum.label).toBe('Platinum')
    expect(TIERS.diamond.label).toBe('Diamond')
  })

  it('has correct CSS class names', () => {
    expect(TIERS.bronze.className).toBe('tier-bronze')
    expect(TIERS.diamond.className).toBe('tier-diamond')
  })
})
