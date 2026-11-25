/** Canonical storage: 24-hour `HH:MM`. User-facing text and API I/O: 12-hour with AM/PM. */

const DISPLAY_RE = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i
const STORAGE_RE = /^([01]\d|2[0-3]):[0-5]\d$/

export function formatTime12h(hhmm24: string): string {
  if (!STORAGE_RE.test(hhmm24)) {
    return hhmm24
  }
  const [hourRaw, minute] = hhmm24.split(":")
  const hour = Number(hourRaw)
  const suffix = hour >= 12 ? "PM" : "AM"
  const hour12 = hour % 12 === 0 ? 12 : hour % 12
  return `${hour12}:${minute} ${suffix}`
}

export function parseTime12hTo24(input: string): string | null {
  const trimmed = input.trim()
  if (STORAGE_RE.test(trimmed)) {
    return trimmed
  }
  const match = trimmed.match(DISPLAY_RE)
  if (!match) {
    return null
  }
  let hour = Number(match[1])
  const minute = match[2]
  const meridiem = match[3]!.toUpperCase()
  if (hour < 1 || hour > 12) {
    return null
  }
  if (meridiem === "AM") {
    if (hour === 12) {
      hour = 0
    }
  } else if (hour !== 12) {
    hour += 12
  }
  return `${hour.toString().padStart(2, "0")}:${minute}`
}

export function isValidTime12hInput(input: string): boolean {
  return parseTime12hTo24(input) !== null
}

export function compareTime24(a: string, b: string): number {
  return a.localeCompare(b)
}