import { eq } from "drizzle-orm"

import { getDb } from "../../../db"
import { academicYears, timetableHolidayAcknowledgements } from "../../../db/schema"
import { ApiError } from "../../platform/errors"
import { eachDate } from "../../../lib/school-dates"
import { classLabel, findConflicts, loadScheduleContext, placementsOnDate } from "./schedule-context"

export type HolidayImpact = {
  affectedCount: number
  entries: Array<{ path: string; message: string }>
}

export async function holidayTimetableImpact(schoolId: string, dates: string[]): Promise<HolidayImpact> {
  const unique = [...new Set(dates)].filter(Boolean).sort()
  if (unique.length === 0) {
    return { affectedCount: 0, entries: [] }
  }
  const years = await getDb().select().from(academicYears).where(eq(academicYears.schoolId, schoolId))
  const details: Array<{ path: string; message: string }> = []
  for (const year of years) {
    const inYear = unique.filter((date) => date >= year.startDate && date <= year.endDate)
    if (inYear.length === 0) {
      continue
    }
    const ctx = await loadScheduleContext(schoolId, year.id)
    for (const date of inYear) {
      for (const placement of placementsOnDate(ctx, date)) {
        details.push({
          path: "timetable",
          message: `${classLabel(placement.entry.gradeName, placement.entry.sectionName)} · ${placement.entry.subjectName} · ${placement.entry.teacherName} on ${date}`,
        })
      }
    }
  }
  return { affectedCount: details.length, entries: details.slice(0, 8) }
}

export async function assertHolidayTimetableAcknowledgement(
  schoolId: string,
  dates: string[],
  acknowledged: boolean,
): Promise<HolidayImpact> {
  const impact = await holidayTimetableImpact(schoolId, dates)
  if (impact.affectedCount === 0 || acknowledged) {
    return impact
  }
  const noun = impact.affectedCount === 1 ? "class is" : "classes are"
  throw new ApiError(
    409,
    "HOLIDAY_TIMETABLE_CONFLICT",
    `${impact.affectedCount} ${noun} already scheduled on this holiday. Confirm to keep those classes on record and show the day as a holiday.`,
    impact.entries,
  )
}

export async function holidayRemovalImpact(schoolId: string, dates: string[]): Promise<HolidayImpact> {
  const unique = [...new Set(dates)].filter(Boolean).sort()
  if (unique.length === 0) {
    return { affectedCount: 0, entries: [] }
  }
  const years = await getDb().select().from(academicYears).where(eq(academicYears.schoolId, schoolId))
  const details: Array<{ path: string; message: string }> = []
  for (const year of years) {
    const inYear = unique.filter((date) => date >= year.startDate && date <= year.endDate)
    if (inYear.length === 0) {
      continue
    }
    for (const date of inYear) {
      const ctx = await loadScheduleContext(schoolId, year.id)
      const withoutHoliday = { ...ctx, holidays: ctx.holidays.filter((row) => row.date !== date) }
      for (const placement of placementsOnDate(withoutHoliday, date)) {
        if (placement.suspended) {
          continue
        }
        const hits = findConflicts(withoutHoliday, {
          ignoreEntryId: placement.entry.id,
          sectionId: placement.entry.sectionId,
          teacherId: placement.entry.teacherId,
          roomId: placement.entry.roomId,
          periodId: placement.periodId,
          dates: [date],
        })
        for (const hit of hits) {
          details.push({
            path: hit.type,
            message: `${date}: ${hit.message}`,
          })
        }
      }
    }
  }
  return { affectedCount: details.length, entries: details.slice(0, 12) }
}

export function datesForCalendarRange(startDate: string, endDate: string): string[] {
  return eachDate(startDate, endDate)
}

export async function recordHolidayAcknowledgement(
  schoolId: string,
  actorId: string,
  values: {
    calendarEntryId?: string | null
    defaultKey?: string | null
    startDate: string
    endDate: string
    affectedCount: number
  },
): Promise<void> {
  if (values.affectedCount < 1) {
    return
  }
  await getDb().insert(timetableHolidayAcknowledgements).values({
    schoolId,
    calendarEntryId: values.calendarEntryId ?? null,
    defaultKey: values.defaultKey ?? null,
    startDate: values.startDate,
    endDate: values.endDate,
    affectedCount: values.affectedCount,
    createdByAdminId: actorId,
  })
}
