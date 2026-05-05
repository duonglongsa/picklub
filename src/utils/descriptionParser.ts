export interface ParsedDescription {
  memberName: string
  content: string
}

/**
 * Extracts member name and content from a transaction description.
 * Format: "Tên thành viên - Nội dung giao dịch"
 * Splits on the FIRST " - " delimiter only.
 * If no delimiter found, returns full description as memberName.
 */
export function parseDescription(description: string): ParsedDescription {
  const delimiterIndex = description.indexOf(' - ')
  if (delimiterIndex === -1) {
    return { memberName: description, content: '' }
  }
  return {
    memberName: description.substring(0, delimiterIndex),
    content: description.substring(delimiterIndex + 3),
  }
}

/**
 * Extracts the target month from a dues description.
 * Pattern: "Tên - Hội phí tháng M/YYYY"
 * Falls back to transaction_date month if pattern not found.
 */
export function extractDuesMonth(description: string, transactionDate: string): string {
  const match = description.match(/tháng\s+(\d{1,2})\/(\d{4})/)
  if (match) {
    const month = match[1].padStart(2, '0')
    const year = match[2]
    return `${year}-${month}`
  }
  return transactionDate.substring(0, 7)
}
