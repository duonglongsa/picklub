import { describe, it, expect } from 'vitest'
import { parseDescription, extractDuesMonth } from '../../utils/descriptionParser'

describe('parseDescription', () => {
  it('splits on first " - " delimiter', () => {
    const result = parseDescription('Nguyễn Văn A - Hội phí tháng 5/2026')
    expect(result).toEqual({
      memberName: 'Nguyễn Văn A',
      content: 'Hội phí tháng 5/2026',
    })
  })

  it('returns full description as memberName when no delimiter', () => {
    const result = parseDescription('Nguyễn Văn A')
    expect(result).toEqual({
      memberName: 'Nguyễn Văn A',
      content: '',
    })
  })

  it('handles multiple " - " delimiters by splitting on first only', () => {
    const result = parseDescription('Trần B - Ủng hộ - Quỹ CLB')
    expect(result).toEqual({
      memberName: 'Trần B',
      content: 'Ủng hộ - Quỹ CLB',
    })
  })

  it('handles empty string', () => {
    const result = parseDescription('')
    expect(result).toEqual({
      memberName: '',
      content: '',
    })
  })

  it('handles description that is just the delimiter', () => {
    const result = parseDescription(' - ')
    expect(result).toEqual({
      memberName: '',
      content: '',
    })
  })
})

describe('extractDuesMonth', () => {
  it('extracts month from "tháng M/YYYY" pattern', () => {
    const result = extractDuesMonth('Nguyễn Văn A - Hội phí tháng 5/2026', '2026-04-15')
    expect(result).toBe('2026-05')
  })

  it('pads single-digit month', () => {
    const result = extractDuesMonth('Trần B - Hội phí tháng 1/2026', '2026-01-10')
    expect(result).toBe('2026-01')
  })

  it('handles two-digit month', () => {
    const result = extractDuesMonth('Lê C - Hội phí tháng 12/2025', '2025-12-01')
    expect(result).toBe('2025-12')
  })

  it('falls back to transactionDate when pattern not found', () => {
    const result = extractDuesMonth('Nguyễn Văn A - Hội phí', '2026-06-20')
    expect(result).toBe('2026-06')
  })

  it('falls back to transactionDate for descriptions without month pattern', () => {
    const result = extractDuesMonth('Mạnh thường quân ủng hộ', '2026-03-15')
    expect(result).toBe('2026-03')
  })
})
