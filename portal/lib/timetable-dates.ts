/** Calendar dates for timetable week navigation (Asia/Kolkata). */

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

export function startOfWeek(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number)
  const dow = new Date(Date.UTC(year!, (month ?? 1) - 1, day ?? 1)).getUTCDay()
  return addDays(iso, dow === 0 ? -6 : 1 - dow)
}