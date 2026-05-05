/**
 * Format a number as Vietnamese Dong with dots separator and "₫" suffix.
 * E.g., 1500000 → "1.500.000 ₫"
 */
export function fmtVND(n: number): string {
  return n.toLocaleString('vi-VN') + ' ₫'
}

/**
 * Short format for Vietnamese Dong.
 * E.g., 1500000 → "1,5tr", 150000 → "150k", 1500 → "1.500 ₫"
 */
export function fmtVNDShort(n: number): string {
  if (n >= 1_000_000) {
    const millions = n / 1_000_000
    // Format with comma as decimal separator (Vietnamese style)
    const formatted = millions % 1 === 0
      ? millions.toString()
      : millions.toLocaleString('vi-VN', { maximumFractionDigits: 1 })
    return formatted + 'tr'
  }
  if (n >= 1_000) {
    const thousands = n / 1_000
    if (thousands % 1 === 0) {
      return thousands.toString() + 'k'
    }
    return fmtVND(n)
  }
  return fmtVND(n)
}

/**
 * Format ISO date string to Vietnamese format.
 * E.g., "2024-01-15" → "15/01/2024"
 */
export function fmtDate(iso: string): string {
  const [year, month, day] = iso.substring(0, 10).split('-')
  return `${day}/${month}/${year}`
}

/**
 * Short date format from ISO string.
 * E.g., "2024-01-15" → "15/01"
 */
export function fmtDateShort(iso: string): string {
  const [, month, day] = iso.substring(0, 10).split('-')
  return `${day}/${month}`
}
