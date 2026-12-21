/** 12-hour clock - use when portal shows shifts, events, or timetables. */

const DISPLAY_RE = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i
const STORAGE_RE = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/

export function formatTime12h(value: string | null | undefined): string {
  if (!value) {
    return ""
  }
  if (DISPLAY_RE.test(value.trim())) {
    return value.trim().replace(/\s*(am|pm)\s*$/i, (m) => ` ${m.trim().toUpperCase()}`)
  }
  const storageMatch = STORAGE_RE.exec(value.trim())
  if (!storageMatch) {
    return value
  }
  const hour = Number(storageMatch[1])
  const minute = storageMatch[2]!
  if (hour > 23 || Number(minute) > 59) {
    return value
  }
  const suffix = hour >= 12 ? "PM" : "AM"
  const hour12 = hour % 12 === 0 ? 12 : hour % 12
  return `${hour12}:${minute} ${suffix}`
}

export const TIME_12H_HINT = "Use 12-hour time with AM or PM (example: 9:00 AM)."