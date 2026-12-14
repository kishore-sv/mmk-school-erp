import { and, asc, eq, gte, lte } from "drizzle-orm"

import { getDb } from "../../../db"
import { classTeacherAssignments, grades, sections } from "../../../db/schema"
import { attendanceRecords, attendanceSessions } from "../../../db/schema/attendance"
import { eachDate, todayInSchoolTimezone } from "../../../lib/school-dates"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import * as attendance from "../attendance/attendance.service"
import { resolveAttendanceDayContext } from "../attendance/attendance-day-context"
import type { AttendanceRecordStatus, SaveStudentRegister } from "../attendance/attendance.schemas"
import { getActiveAcademicYear } from "../academic-years/academic-years.service"

import type { PortalFeaturesUser } from "./service"
import { contextStudentId, studentPlacement } from "./service"

type PortalSessionSlice = { selectedStudentId: string | null }

type Meta = { ipAddress: string | null; userAgent: string | null; correlationId: string | null }

function monthBounds(year: number, month: number): { from: string; to: string } {
  const from = `${year}-${String(month).padStart(2, "0")}-01`
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const to = `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`
  return { from, to }
}

const EMPTY_ATTENDANCE_SUMMARY = {
  present: 0,
  absent: 0,
  late: 0,
  half_day: 0,
  leave: 0,
  excused: 0,
  unmarked: 0,
  holiday: 0,
  nonWorking: 0,
} as const

type AttendanceSummary = {
  present: number
  absent: number
  late: number
  half_day: number
  leave: number
  excused: number
  unmarked: number
  holiday: number
  nonWorking: number
}

function attendancePresentTotal(summary: AttendanceSummary) {
  return summary.present + summary.half_day
}

function attendancePresentPercent(summary: AttendanceSummary) {
  const present = attendancePresentTotal(summary)
  const absent = summary.absent
  const counted = present + absent
  if (counted === 0) {
    return 0
  }
  return Math.round((present / counted) * 100)
}

/** Working school days in range when attendance can be marked (excludes holidays and week-offs). */
function attendanceTotalClasses(summary: AttendanceSummary) {
  return (
    summary.present +
    summary.absent +
    summary.late +
    summary.half_day +
    summary.leave +
    summary.excused +
    summary.unmarked
  )
}

async function loadStudentStatusByDate(params: {
  schoolId: string
  academicYearId: string
  sectionId: string
  enrollmentId: string
  from: string
  to: string
}) {
  const statusRows = await getDb()
    .select({
      date: attendanceSessions.attendanceDate,
      status: attendanceRecords.status,
    })
    .from(attendanceSessions)
    .innerJoin(attendanceRecords, eq(attendanceRecords.sessionId, attendanceSessions.id))
    .where(
      and(
        eq(attendanceSessions.schoolId, params.schoolId),
        eq(attendanceSessions.academicYearId, params.academicYearId),
        eq(attendanceSessions.sectionId, params.sectionId),
        eq(attendanceSessions.sessionKind, "student_section"),
        eq(attendanceSessions.status, "submitted"),
        gte(attendanceSessions.attendanceDate, params.from),
        lte(attendanceSessions.attendanceDate, params.to),
        eq(attendanceRecords.studentEnrollmentId, params.enrollmentId),
      ),
    )
  return new Map(statusRows.map((row) => [row.date, row.status as AttendanceRecordStatus]))
}

async function buildStudentAttendanceRange(
  school: ResolvedSchool,
  academicYearId: string,
  sectionId: string,
  enrollmentId: string,
  from: string,
  to: string,
  opts?: { includeDays?: boolean },
) {
  const dates = eachDate(from, to)
  const statusByDate = await loadStudentStatusByDate({
    schoolId: school.id,
    academicYearId,
    sectionId,
    enrollmentId,
    from,
    to,
  })

  const summary: AttendanceSummary = { ...EMPTY_ATTENDANCE_SUMMARY }
  const days = []

  for (const date of dates) {
    const context = await resolveAttendanceDayContext(school, academicYearId, date)
    let status: AttendanceRecordStatus | null = statusByDate.get(date) ?? null
    if (!context.canMarkAttendance) {
      status = null
      if (context.isHoliday) {
        summary.holiday += 1
      } else {
        summary.nonWorking += 1
      }
    } else if (status) {
      summary[status] += 1
    } else {
      summary.unmarked += 1
    }
    if (opts?.includeDays) {
      days.push({
        date,
        dayOfWeek: context.dayOfWeek,
        isWorkingDay: context.isWorkingDay,
        isHoliday: context.isHoliday,
        holidayTitle: context.holidayTitle,
        status,
      })
    }
  }

  return { summary, days }
}

async function activeYearOrThrow(schoolId: string) {
  const year = await getActiveAcademicYear(schoolId)
  if (!year) {
    throw new ApiError(404, "NO_ACTIVE_YEAR", "No active academic year is set for this school.")
  }
  return year
}

export async function assertActiveClassTeacher(
  schoolId: string,
  staffId: string,
  academicYearId: string,
  sectionId: string,
) {
  const [row] = await getDb()
    .select({ id: classTeacherAssignments.id })
    .from(classTeacherAssignments)
    .where(
      and(
        eq(classTeacherAssignments.schoolId, schoolId),
        eq(classTeacherAssignments.staffId, staffId),
        eq(classTeacherAssignments.academicYearId, academicYearId),
        eq(classTeacherAssignments.sectionId, sectionId),
        eq(classTeacherAssignments.status, "active"),
      ),
    )
    .limit(1)
  if (!row) {
    throw new ApiError(403, "FORBIDDEN", "You are not the class teacher for this section.")
  }
}

export async function portalStudentAttendanceMonth(
  school: ResolvedSchool,
  user: PortalFeaturesUser,
  session: PortalSessionSlice,
  year: number,
  month: number,
) {
  if (user.role === "teacher") {
    throw new ApiError(400, "VALIDATION_ERROR", "This view is not available for your role.")
  }

  const studentId = contextStudentId(user, session)
  const placement = await studentPlacement(school.id, studentId)
  if (!placement.enrollmentId || !placement.sectionId) {
    throw new ApiError(404, "NO_ENROLLMENT", "This student is not enrolled in a class for the active year.")
  }

  const { from, to } = monthBounds(year, month)

  const activeYear = await activeYearOrThrow(school.id)
  const today = todayInSchoolTimezone()
  const yearTo = today < activeYear.endDate ? today : activeYear.endDate
  const yearFrom =
    activeYear.startDate > yearTo ? yearTo : activeYear.startDate

  const [monthData, yearData] = await Promise.all([
    buildStudentAttendanceRange(
      school,
      placement.academicYear.id,
      placement.sectionId,
      placement.enrollmentId,
      from,
      to,
      { includeDays: true },
    ),
    buildStudentAttendanceRange(
      school,
      placement.academicYear.id,
      placement.sectionId,
      placement.enrollmentId,
      yearFrom,
      yearTo,
    ),
  ])

  const { summary, days } = monthData
  const yearSummary = yearData.summary

  const classLabel = [placement.classLabel, placement.sectionLabel].filter(Boolean).join(" – ") || null

  return {
    view: user.role === "parent" ? ("parent" as const) : ("student" as const),
    contextLabel:
      user.role === "parent"
        ? `${placement.displayName}${classLabel ? ` · ${classLabel}` : ""}`
        : null,
    academicYear: placement.academicYear,
    student: {
      studentId: placement.studentId,
      displayName: placement.displayName,
      rollNumber: placement.rollNumber,
      classLabel: placement.classLabel,
      sectionLabel: placement.sectionLabel,
    },
    month: { year, month, from, to },
    summary,
    days,
    yearSummary: {
      from: yearFrom,
      to: yearTo,
      academicYearName: activeYear.name,
      present: attendancePresentTotal(yearSummary),
      absent: yearSummary.absent,
      totalClasses: attendanceTotalClasses(yearSummary),
      percent: attendancePresentPercent(yearSummary),
    },
  }
}

export async function portalClassTeacherSections(school: ResolvedSchool, staffId: string) {
  const year = await activeYearOrThrow(school.id)
  const rows = await getDb()
    .select({
      sectionId: sections.id,
      gradeId: grades.id,
      gradeName: grades.name,
      sectionName: sections.name,
    })
    .from(classTeacherAssignments)
    .innerJoin(sections, eq(sections.id, classTeacherAssignments.sectionId))
    .innerJoin(grades, eq(grades.id, sections.gradeId))
    .where(
      and(
        eq(classTeacherAssignments.schoolId, school.id),
        eq(classTeacherAssignments.staffId, staffId),
        eq(classTeacherAssignments.academicYearId, year.id),
        eq(classTeacherAssignments.status, "active"),
        eq(sections.status, "active"),
      ),
    )
    .orderBy(asc(grades.displayOrder), asc(sections.name))

  return {
    academicYear: { id: year.id, name: year.name },
    sections: rows.map((row) => ({
      sectionId: row.sectionId,
      gradeId: row.gradeId,
      label: `${row.gradeName} – ${row.sectionName}`,
    })),
  }
}

export async function portalClassTeacherRegister(
  school: ResolvedSchool,
  staffId: string,
  sectionId: string,
  date: string,
) {
  const year = await activeYearOrThrow(school.id)
  await assertActiveClassTeacher(school.id, staffId, year.id, sectionId)
  return attendance.getStudentRegister(school, null, year.id, sectionId, date)
}

export async function portalClassTeacherSave(
  school: ResolvedSchool,
  staffId: string,
  body: SaveStudentRegister,
  meta: Meta,
) {
  await assertActiveClassTeacher(school.id, staffId, body.academicYearId, body.sectionId)
  const year = await activeYearOrThrow(school.id)
  if (body.academicYearId !== year.id) {
    throw new ApiError(400, "VALIDATION_ERROR", "Attendance can only be marked for the active academic year.")
  }
  return attendance.saveStudentRegister(school, null, body, meta)
}

export async function portalClassTeacherSubmit(
  school: ResolvedSchool,
  staffId: string,
  academicYearId: string,
  sectionId: string,
  date: string,
  meta: Meta,
) {
  await assertActiveClassTeacher(school.id, staffId, academicYearId, sectionId)
  const year = await activeYearOrThrow(school.id)
  if (academicYearId !== year.id) {
    throw new ApiError(400, "VALIDATION_ERROR", "Attendance can only be submitted for the active academic year.")
  }
  return attendance.submitStudentRegister(school, null, academicYearId, sectionId, date, meta)
}