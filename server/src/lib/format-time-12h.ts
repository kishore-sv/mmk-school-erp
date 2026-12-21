/** 24h HH:mm or HH:mm:ss → 12h display (e.g. 7:34 PM). */

const DISPLAY_RE = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i
const STORAGE_RE = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/

export function formatTime12h(value: string | null | undefined): string {
  if (!value?.trim()) {
    return ""
  }
  const trimmed = value.trim()
  if (DISPLAY_RE.test(trimmed)) {
    return trimmed.replace(/\s*(am|pm)\s*$/i, (m) => ` ${m.trim().toUpperCase()}`)
  }
  const match = STORAGE_RE.exec(trimmed)
  if (!match) {
    return trimmed
  }
  const hour = Number(match[1])
  const minute = match[2]!
  if (hour > 23 || Number(minute) > 59) {
    return trimmed
  }
  const suffix = hour >= 12 ? "PM" : "AM"
  const hour12 = hour % 12 === 0 ? 12 : hour % 12
  return `${hour12}:${minute} ${suffix}`
}