import { describe, it, expect } from 'vitest'
import { fmtVND, fmtVNDShort, fmtDate, fmtDateShort } from '../../utils/formatters'

describe('fmtVND', () => {
  it('formats 1500000 as "1.500.000 ₫"', () => {
    expect(fmtVND(1500000)).toBe('1.500.000 ₫')
  })

  it('formats 0 as "0 ₫"', () => {
    expect(fmtVND(0)).toBe('0 ₫')
  })

  it('formats 500 as "500 ₫"', () => {
    expect(fmtVND(500)).toBe('500 ₫')
  })

  it('formats large number 10000000 as "10.000.000 ₫"', () => {
    expect(fmtVND(10000000)).toBe('10.000.000 ₫')
  })
})

describe('fmtVNDShort', () => {
  it('formats millions with "tr" suffix', () => {
    expect(fmtVNDShort(1500000)).toBe('1,5tr')
  })

  it('formats exact millions without decimal', () => {
    expect(fmtVNDShort(2000000)).toBe('2tr')
  })

  it('formats thousands with "k" suffix', () => {
    expect(fmtVNDShort(150000)).toBe('150k')
  })

  it('formats small numbers with full VND format', () => {
    expect(fmtVNDShort(1500)).toBe('1.500 ₫')
  })

  it('formats numbers below 1000 with full VND format', () => {
    expect(fmtVNDShort(500)).toBe('500 ₫')
  })
})

describe('fmtDate', () => {
  it('formats "2024-01-15" as "15/01/2024"', () => {
    expect(fmtDate('2024-01-15')).toBe('15/01/2024')
  })

  it('formats "2023-12-31" as "31/12/2023"', () => {
    expect(fmtDate('2023-12-31')).toBe('31/12/2023')
  })

  it('handles ISO datetime strings by extracting date part', () => {
    expect(fmtDate('2024-01-15T10:30:00Z')).toBe('15/01/2024')
  })
})

describe('fmtDateShort', () => {
  it('formats "2024-01-15" as "15/01"', () => {
    expect(fmtDateShort('2024-01-15')).toBe('15/01')
  })

  it('formats "2023-12-31" as "31/12"', () => {
    expect(fmtDateShort('2023-12-31')).toBe('31/12')
  })

  it('handles ISO datetime strings by extracting date part', () => {
    expect(fmtDateShort('2024-01-15T10:30:00Z')).toBe('15/01')
  })
})
