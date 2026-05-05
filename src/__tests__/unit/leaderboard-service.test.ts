import { describe, it, expect } from 'vitest'
import { calculateStreak } from '../../services/leaderboard'

describe('calculateStreak', () => {
  it('returns empty string for no matches', () => {
    expect(calculateStreak([])).toBe('')
  })

  it('returns W1 for a single win', () => {
    const matches = [{ is_winner: true, played_at: '2024-01-01T00:00:00Z' }]
    expect(calculateStreak(matches)).toBe('W1')
  })

  it('returns L1 for a single loss', () => {
    const matches = [{ is_winner: false, played_at: '2024-01-01T00:00:00Z' }]
    expect(calculateStreak(matches)).toBe('L1')
  })

  it('returns W3 for three consecutive wins', () => {
    const matches = [
      { is_winner: true, played_at: '2024-01-03T00:00:00Z' },
      { is_winner: true, played_at: '2024-01-02T00:00:00Z' },
      { is_winner: true, played_at: '2024-01-01T00:00:00Z' },
    ]
    expect(calculateStreak(matches)).toBe('W3')
  })

  it('returns L2 for two consecutive losses', () => {
    const matches = [
      { is_winner: false, played_at: '2024-01-02T00:00:00Z' },
      { is_winner: false, played_at: '2024-01-01T00:00:00Z' },
    ]
    expect(calculateStreak(matches)).toBe('L2')
  })

  it('stops counting at the first different result', () => {
    const matches = [
      { is_winner: true, played_at: '2024-01-05T00:00:00Z' },
      { is_winner: true, played_at: '2024-01-04T00:00:00Z' },
      { is_winner: false, played_at: '2024-01-03T00:00:00Z' },
      { is_winner: true, played_at: '2024-01-02T00:00:00Z' },
      { is_winner: true, played_at: '2024-01-01T00:00:00Z' },
    ]
    expect(calculateStreak(matches)).toBe('W2')
  })

  it('handles loss streak followed by wins', () => {
    const matches = [
      { is_winner: false, played_at: '2024-01-04T00:00:00Z' },
      { is_winner: false, played_at: '2024-01-03T00:00:00Z' },
      { is_winner: false, played_at: '2024-01-02T00:00:00Z' },
      { is_winner: true, played_at: '2024-01-01T00:00:00Z' },
    ]
    expect(calculateStreak(matches)).toBe('L3')
  })
})
