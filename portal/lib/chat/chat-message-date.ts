const CHAT_MESSAGE_TIME_ZONE = "Asia/Kolkata"

/** Calendar day key in the chat display timezone (YYYY-MM-DD). */
export function messageCalendarDayKey(iso: string): string | null {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return null
  }
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: CHAT_MESSAGE_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date)
  const year = parts.find((p) => p.type === "year")?.value
  const month = parts.find((p) => p.type === "month")?.value
  const day = parts.find((p) => p.type === "day")?.value
  if (!year || !month || !day) {
    return null
  }
  return `${year}-${month}-${day}`
}

/** Centered date chip label, e.g. "August 4, 2026". */
export function formatChatMessageDateSeparator(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return ""
  }
  return new Intl.DateTimeFormat("en-US", {
    timeZone: CHAT_MESSAGE_TIME_ZONE,
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date)
}