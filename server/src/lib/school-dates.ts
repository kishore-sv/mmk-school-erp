/** Date-only helpers. Timetable dates are calendar dates in Asia/Kolkata, never instants. */

export const SCHOOL_TIMEZONE = "Asia/Kolkata"

export function todayInSchoolTimezone(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: SCHOOL_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now)
}

export function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number)
  const date = new Date(Date.UTC(year!, (month ?? 1) - 1, day ?? 1))
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export function dayOfWeek(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number)
  return new Date(Date.UTC(year!, (month ?? 1) - 1, day ?? 1)).getUTCDay()
}

export function eachDate(start: string, end: string): string[] {
  if (start > end) {
    return []
  }
  const dates: string[] = []
  let cursor = start
  while (cursor <= end) {
    dates.push(cursor)
    cursor = addDays(cursor, 1)
    if (dates.length > 400) {
      break
    }
  }
  return dates
}

export function weekdayName(dow: number): string {
  return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][dow] ?? "Day"
}

export function rangesOverlap(
  aFrom: string,
  aUntil: string | null,
  bFrom: string,
  bUntil: string | null,
  boundStart: string,
  boundEnd: string,
): boolean {
  const startA = aFrom || boundStart
  const endA = aUntil || boundEnd
  const startB = bFrom || boundStart
  const endB = bUntil || boundEnd
  return startA <= endB && startB <= endA
}

export function toMinutes(hhmm: string): number {
  const [hour, minute] = hhmm.split(":").map(Number)
  return (hour ?? 0) * 60 + (minute ?? 0)
}

export function fromMinutes(total: number): string {
  const clamped = Math.max(0, Math.min(total, 23 * 60 + 59))
  const hour = Math.floor(clamped / 60)
  const minute = clamped % 60
  return `${hour.toString().padStart(2, "0")}:${minute.toString().padStart(2, "0")}`
}

export function timesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return toMinutes(aStart) < toMinutes(bEnd) && toMinutes(bStart) < toMinutes(aEnd)
}
