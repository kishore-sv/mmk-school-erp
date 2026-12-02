import type { PortalAttendanceDay } from "../types/attendance"
import { schoolToday } from "./timetable-dates"

export function monthCursorFromToday(): { year: number; month: number } {
  const today = schoolToday()
  return { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) }
}

export function shiftAttendanceMonth(year: number, month: number, delta: number) {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1))
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 }
}

export function buildAttendanceMonthCells(days: PortalAttendanceDay[]) {
  if (days.length === 0) {
    return [] as Array<PortalAttendanceDay | null>
  }
  const year = Number(days[0]!.date.slice(0, 4))
  const month = Number(days[0]!.date.slice(5, 7))
  const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay()
  const byDate = new Map(days.map((day) => [day.date, day]))
  const blanks: Array<PortalAttendanceDay | null> = Array.from({ length: firstDow }, () => null)
  const dateKeys = days.map((day) => day.date)
  const cells: Array<PortalAttendanceDay | null> = [...blanks]
  for (const dateKey of dateKeys) {
    cells.push(byDate.get(dateKey) ?? null)
  }
  return cells
}