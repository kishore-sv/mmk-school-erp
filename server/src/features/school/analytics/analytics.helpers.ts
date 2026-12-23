import { and, eq, type SQL } from "drizzle-orm"

import { getDb } from "../../../db"
import { academicYears, grades, schoolWorkingDays, sections, studentEnrollments } from "../../../db/schema"
import { addDays, dayOfWeek, eachDate, todayInSchoolTimezone } from "../../../lib/school-dates"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { listHolidayDays } from "../calendar/holiday-query"
import type { AnalyticsQuery } from "./analytics.schemas"

export type ResolvedAnalyticsContext = {
  year: typeof academicYears.$inferSelect
  fromDate: string
  toDate: string
  isSchoolDay: (date: string) => boolean
  schoolDays: string[]
}

export const ATTENDANCE_PRESENT_STATUSES = ["present", "late", "half_day"] as const

export const METRIC_DEFINITIONS = {
  enrolledStudents:
    "Active student enrollments for the selected academic year (status active), after grade/section filters.",
  newlyAdmittedStudents:
    "Enrollments whose enrolled_on falls within the selected date range (new admissions in period).",
  archivedOrWithdrawnStudents:
    "Enrollments with status withdrawn, transferred, archived, or completed for the academic year.",
  activeTeachers: "Staff profiles with status active and employment status active or on_leave.",
  newTeachers: "Active staff whose joining_date falls within the selected date range.",
  todayAttendancePercentage:
    "Among submitted student section attendance records for today: (present + late + half_day) / marked records × 100.",
  attendancePercentage:
    "Among submitted student section attendance records on school working days: (present + late + half_day) / marked records × 100.",
  admissionConversionRate:
    "Enrolled applications ÷ applications created in period (excluding withdrawn), using distinct application rows.",
  examinationPassPercentage:
    "Among students in the latest published result snapshot per examination: overall percentage ≥ publication pass threshold.",
} as const

export async function resolveAnalyticsContext(
  school: ResolvedSchool,
  query: AnalyticsQuery,
): Promise<ResolvedAnalyticsContext> {
  const db = getDb()
  const [year] = await db
    .select()
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, school.id), eq(academicYears.id, query.academicYearId)))
    .limit(1)
  if (!year) {
    throw new ApiError(400, "VALIDATION_ERROR", "Academic year not found for this school.")
  }

  const today = todayInSchoolTimezone()
  const yearEndCap = today < year.endDate ? today : year.endDate
  let fromDate = query.fromDate ?? year.startDate
  let toDate = query.toDate ?? yearEndCap

  if (fromDate < year.startDate) {
    fromDate = year.startDate
  }
  if (toDate > year.endDate) {
    toDate = year.endDate
  }
  if (fromDate > toDate) {
    throw new ApiError(400, "VALIDATION_ERROR", "fromDate must be on or before toDate.")
  }

  const workingRows = await db
    .select({ dayOfWeek: schoolWorkingDays.dayOfWeek, isWorking: schoolWorkingDays.isWorking })
    .from(schoolWorkingDays)
    .where(eq(schoolWorkingDays.schoolId, school.id))
  const workingMap = new Map(workingRows.map((row) => [row.dayOfWeek, row.isWorking]))

  const holidays = await listHolidayDays(school.id, fromDate, toDate)
  const holidayDates = new Set(holidays.map((row) => row.date))

  const isSchoolDay = (date: string) => {
    if (holidayDates.has(date)) {
      return false
    }
    const dow = dayOfWeek(date)
    return workingMap.get(dow) ?? (dow !== 0 && dow !== 6)
  }

  const schoolDays = eachDate(fromDate, toDate).filter(isSchoolDay)

  return { year, fromDate, toDate, isSchoolDay, schoolDays }
}

export function enrollmentFilterConditions(schoolId: string, query: AnalyticsQuery): SQL[] {
  const conditions: SQL[] = [
    eq(studentEnrollments.schoolId, schoolId),
    eq(studentEnrollments.academicYearId, query.academicYearId),
  ]
  if (query.gradeId) {
    conditions.push(eq(studentEnrollments.gradeId, query.gradeId))
  }
  if (query.sectionId) {
    conditions.push(eq(studentEnrollments.sectionId, query.sectionId))
  }
  return conditions
}

export async function assertSectionInScope(schoolId: string, query: AnalyticsQuery) {
  if (!query.sectionId) {
    return
  }
  const db = getDb()
  const sectionConditions = [
    eq(sections.schoolId, schoolId),
    eq(sections.academicYearId, query.academicYearId),
    eq(sections.id, query.sectionId),
  ]
  if (query.gradeId) {
    sectionConditions.push(eq(sections.gradeId, query.gradeId))
  }
  const [row] = await db
    .select({ id: sections.id })
    .from(sections)
    .where(and(...sectionConditions))
    .limit(1)
  if (!row) {
    throw new ApiError(400, "VALIDATION_ERROR", "Section not found for this academic year and grade filter.")
  }
}

export async function assertGradeInScope(schoolId: string, query: AnalyticsQuery) {
  if (!query.gradeId) {
    return
  }
  const db = getDb()
  const [row] = await db
    .select({ id: grades.id })
    .from(grades)
    .where(and(eq(grades.schoolId, schoolId), eq(grades.id, query.gradeId)))
    .limit(1)
  if (!row) {
    throw new ApiError(400, "VALIDATION_ERROR", "Grade not found for this school.")
  }
}

export function monthKeysBetween(fromDate: string, toDate: string): string[] {
  const keys: string[] = []
  let cursor = fromDate.slice(0, 7)
  const endKey = toDate.slice(0, 7)
  while (cursor <= endKey) {
    keys.push(cursor)
    const [y, m] = cursor.split("-").map(Number)
    const next = m === 12 ? `${y! + 1}-01` : `${y}-${String(m! + 1).padStart(2, "0")}`
    cursor = next
    if (keys.length > 48) {
      break
    }
  }
  return keys
}

export function previousPeriodBounds(fromDate: string, toDate: string): { from: string; to: string } | null {
  const start = new Date(`${fromDate}T00:00:00.000Z`)
  const end = new Date(`${toDate}T00:00:00.000Z`)
  const days = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1
  if (days <= 0) {
    return null
  }
  return {
    from: addDays(fromDate, -days),
    to: addDays(toDate, -days),
  }
}