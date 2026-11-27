export function schoolToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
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

export function startOfWeek(iso: string): string {
  const dow = dayOfWeek(iso)
  return addDays(iso, dow === 0 ? -6 : 1 - dow)
}

/** Keep the visible week inside an academic year range. */
export function clampWeekStart(iso: string, yearStart: string, yearEnd: string): string {
  let week = startOfWeek(iso)
  if (addDays(week, 6) < yearStart) {
    week = startOfWeek(yearStart)
  }
  if (week > yearEnd) {
    week = startOfWeek(yearEnd)
  }
  return week
}

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
