import { and, eq } from "drizzle-orm"

import { getDb } from "../../../db"
import { academicYears, schoolWorkingDays } from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { listHolidayDays } from "../calendar/holiday-query"

export type AttendanceDayContext = {
  date: string
  dayOfWeek: number
  isWorkingDay: boolean
  isHoliday: boolean
  holidayTitle: string | null
  canMarkAttendance: boolean
  blockReason: string | null
}

function dayOfWeekFromIso(date: string): number {
  const [y, m, d] = date.split("-").map(Number)
  return new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay()
}

async function assertYearInRange(schoolId: string, academicYearId: string, date: string) {
  const [year] = await getDb()
    .select({
      startDate: academicYears.startDate,
      endDate: academicYears.endDate,
    })
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, academicYearId)))
    .limit(1)
  if (!year) {
    return { ok: false as const, reason: "The academic year was not found." }
  }
  if (date < year.startDate || date > year.endDate) {
    return { ok: false as const, reason: "This date is outside the selected academic year." }
  }
  return { ok: true as const }
}

export async function resolveAttendanceDayContext(
  school: ResolvedSchool,
  academicYearId: string,
  date: string,
): Promise<AttendanceDayContext> {
  const yearCheck = await assertYearInRange(school.id, academicYearId, date)
  const dayOfWeek = dayOfWeekFromIso(date)

  const workingRows = await getDb()
    .select({ isWorking: schoolWorkingDays.isWorking })
    .from(schoolWorkingDays)
    .where(and(eq(schoolWorkingDays.schoolId, school.id), eq(schoolWorkingDays.dayOfWeek, dayOfWeek)))
    .limit(1)
  const isWorkingDay = workingRows[0]?.isWorking ?? (dayOfWeek !== 0 && dayOfWeek !== 6)

  const holidays = await listHolidayDays(school.id, date, date)
  const holiday = holidays[0]
  const isHoliday = Boolean(holiday)

  let blockReason: string | null = null
  if (!yearCheck.ok) {
    blockReason = yearCheck.reason
  } else if (isHoliday) {
    blockReason = `Holiday: ${holiday?.title ?? "School holiday"}.`
  } else if (!isWorkingDay) {
    blockReason = "This is a non-working day for the school."
  }

  return {
    date,
    dayOfWeek,
    isWorkingDay,
    isHoliday,
    holidayTitle: holiday?.title ?? null,
    canMarkAttendance: blockReason === null,
    blockReason,
  }
}