import type { PortalCalendarEntry } from "../types/portal"

export const CALENDAR_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const

export const CALENDAR_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const

export type CalendarGridCell = {
  iso: string | null
  day: number | null
}

export function entriesForDay(entries: PortalCalendarEntry[], iso: string) {
  return entries.filter((entry) => entry.startDate <= iso && entry.endDate >= iso)
}

export function dayHasHoliday(entries: PortalCalendarEntry[], iso: string) {
  return entriesForDay(entries, iso).some((entry) => entry.kind === "holiday")
}

export function dayHasEvent(entries: PortalCalendarEntry[], iso: string) {
  return entriesForDay(entries, iso).some((entry) => entry.kind === "event")
}

export function buildMonthGrid(year: number, month: number): CalendarGridCell[] {
  const firstDow = new Date(year, month - 1, 1).getDay()
  const daysInMonth = new Date(year, month, 0).getDate()
  const cells: CalendarGridCell[] = []
  for (let i = 0; i < firstDow; i++) {
    cells.push({ iso: null, day: null })
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
    cells.push({ iso, day })
  }
  while (cells.length % 7 !== 0) {
    cells.push({ iso: null, day: null })
  }
  return cells
}

export function sortDayEntries(entries: PortalCalendarEntry[]) {
  return [...entries].sort((a, b) => {
    if (a.kind !== b.kind) {
      return a.kind === "holiday" ? -1 : 1
    }
    if (a.allDay !== b.allDay) {
      return a.allDay ? -1 : 1
    }
    const startA = a.startTime ?? "00:00"
    const startB = b.startTime ?? "00:00"
    return startA.localeCompare(startB)
  })
}

export function shiftCalendarMonth(year: number, month: number, delta: number) {
  let nextMonth = month + delta
  let nextYear = year
  if (nextMonth < 1) {
    nextMonth = 12
    nextYear -= 1
  } else if (nextMonth > 12) {
    nextMonth = 1
    nextYear += 1
  }
  return { year: nextYear, month: nextMonth }
}