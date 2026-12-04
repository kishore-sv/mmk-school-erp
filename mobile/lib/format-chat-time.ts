/** 12-hour AM/PM, matching web admin time display. */
export function formatChatListTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return ""
  }
  const now = new Date()
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  if (sameDay) {
    return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", hour12: true })
  }
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate()
  if (isYesterday) {
    return "Yesterday"
  }
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" })
}

export function formatMessageTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return ""
  }
  return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", hour12: true })
}

/** Local calendar day key for grouping messages (YYYY-M-D, month 0-based). */
export function messageCalendarDayKey(iso: string): string | null {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return null
  }
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

/** Centered date chip label, e.g. "August 4, 2026". */
export function formatMessageDateSeparator(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return ""
  }
  return date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
}