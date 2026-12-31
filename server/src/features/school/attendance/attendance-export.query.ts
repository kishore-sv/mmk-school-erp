import { and, asc, eq, gte, lte, sql } from "drizzle-orm"

import { getDb } from "../../../db"
import { academicYears, grades, schools, sections, studentEnrollments, students } from "../../../db/schema"
import { attendanceRecords, attendanceSessions } from "../../../db/schema/attendance"
import { schoolDepartments, staffProfiles } from "../../../db/schema/people-management"
import { formatExportDate } from "../../../lib/spreadsheet/dates"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import {
  assertGradeInScope,
  assertSectionInScope,
  ATTENDANCE_PRESENT_STATUSES,
  monthKeysBetween,
  resolveAnalyticsContext,
} from "../analytics/analytics.helpers"
import type { AnalyticsQuery } from "../analytics/analytics.schemas"

import { ATTENDANCE_STATUS_LABELS, attendancePercentage } from "./attendance-export.helpers"
import type {
  StudentAttendanceExportRequest,
  TeacherAttendanceExportRequest,
} from "./attendance-export.schemas"
import type { AttendanceRecordStatus } from "./attendance.schemas"

export type AttendanceDetailRow = {
  academicYear: string
  date: string
  dateDisplay: string
  gradeName: string | null
  sectionName: string | null
  studentName: string | null
  admissionNumber: string | null
  rollNumber: string | null
  teacherName: string | null
  employeeId: string | null
  departmentName: string | null
  status: AttendanceRecordStatus
  statusLabel: string
  remarks: string | null
}

export type AttendanceAggregateRow = {
  groupLabel: string
  gradeName: string | null
  sectionName: string | null
  monthKey: string | null
  applicableSchoolDays: number
  markedDays: number
  fullPresent: number
  halfPresent: number
  late: number
  absent: number
  leave: number
  presentTotal: number
  attendancePercentage: number | null
}

export type AttendanceExportPreview = {
  recordCount: number
  reportTitle: string
  academicYearName: string
  fromDate: string
  toDate: string
  fromDateDisplay: string
  toDateDisplay: string
  filterSummary: string
  formatLabel: string
  applicableSchoolDays: number
  summary: {
    markedRecords: number
    presentRecords: number
    attendancePercentage: number | null
  }
}

export type AttendanceExportDataset = {
  preview: AttendanceExportPreview
  detailRows: AttendanceDetailRow[] | null
  aggregateRows: AttendanceAggregateRow[] | null
  isDetailReport: boolean
}

const presentSql = sql.join(
  ATTENDANCE_PRESENT_STATUSES.map((s) => sql`${s}`),
  sql`, `,
)

async function resolveYear(schoolId: string, academicYearId: string) {
  const [year] = await getDb()
    .select()
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, academicYearId)))
    .limit(1)
  if (!year) {
    throw new ApiError(400, "VALIDATION_ERROR", "Academic year not found for this school.")
  }
  return year
}

function studentAnalyticsQuery(body: StudentAttendanceExportRequest): AnalyticsQuery {
  return {
    academicYearId: body.academicYearId,
    gradeId: body.gradeId,
    sectionId: body.sectionId,
    fromDate: body.fromDate,
    toDate: body.toDate,
  }
}

export async function assertStudentExportScope(school: ResolvedSchool, body: StudentAttendanceExportRequest) {
  const query = studentAnalyticsQuery(body)
  await assertGradeInScope(school.id, query)
  await assertSectionInScope(school.id, query)
  const year = await resolveYear(school.id, body.academicYearId)
  if (body.fromDate < year.startDate || body.toDate > year.endDate) {
    throw new ApiError(400, "VALIDATION_ERROR", "Dates must fall within the selected academic year.")
  }
  if (body.enrollmentId && body.sectionId) {
    const [enrollment] = await getDb()
      .select({ id: studentEnrollments.id })
      .from(studentEnrollments)
      .where(
        and(
          eq(studentEnrollments.schoolId, school.id),
          eq(studentEnrollments.id, body.enrollmentId),
          eq(studentEnrollments.sectionId, body.sectionId),
          eq(studentEnrollments.academicYearId, body.academicYearId),
        ),
      )
      .limit(1)
    if (!enrollment) {
      throw new ApiError(400, "VALIDATION_ERROR", "Student not found in the selected class and section.")
    }
  }
}

export async function assertTeacherExportScope(school: ResolvedSchool, body: TeacherAttendanceExportRequest) {
  const year = await resolveYear(school.id, body.academicYearId)
  if (body.fromDate < year.startDate || body.toDate > year.endDate) {
    throw new ApiError(400, "VALIDATION_ERROR", "Dates must fall within the selected academic year.")
  }
  if (body.departmentId) {
    const [dept] = await getDb()
      .select({ id: schoolDepartments.id })
      .from(schoolDepartments)
      .where(and(eq(schoolDepartments.schoolId, school.id), eq(schoolDepartments.id, body.departmentId)))
      .limit(1)
    if (!dept) {
      throw new ApiError(400, "VALIDATION_ERROR", "Department not found for this school.")
    }
  }
}

function studentSessionConditions(schoolId: string, body: StudentAttendanceExportRequest) {
  const conditions = [
    eq(attendanceSessions.schoolId, schoolId),
    eq(attendanceSessions.academicYearId, body.academicYearId),
    eq(attendanceSessions.sessionKind, "student_section"),
    eq(attendanceSessions.status, "submitted"),
    gte(attendanceSessions.attendanceDate, body.fromDate),
    lte(attendanceSessions.attendanceDate, body.toDate),
  ]
  if (body.sectionId) {
    conditions.push(eq(attendanceSessions.sectionId, body.sectionId))
  }
  return conditions
}

function teacherSessionConditions(schoolId: string, body: TeacherAttendanceExportRequest) {
  return [
    eq(attendanceSessions.schoolId, schoolId),
    eq(attendanceSessions.academicYearId, body.academicYearId),
    eq(attendanceSessions.sessionKind, "teacher"),
    eq(attendanceSessions.status, "submitted"),
    gte(attendanceSessions.attendanceDate, body.fromDate),
    lte(attendanceSessions.attendanceDate, body.toDate),
  ]
}

export async function loadStudentAttendanceExport(
  school: ResolvedSchool,
  body: StudentAttendanceExportRequest,
  reportTitle: string,
  formatLabel: string,
): Promise<AttendanceExportDataset> {
  await assertStudentExportScope(school, body)
  const year = await resolveYear(school.id, body.academicYearId)
  const ctx = await resolveAnalyticsContext(school, studentAnalyticsQuery(body))
  const isDetail = body.reportType === "daily" || body.reportType === "date_range"

  const filterParts: string[] = []
  if (body.gradeId) {
    const [grade] = await getDb()
      .select({ name: grades.name })
      .from(grades)
      .where(and(eq(grades.schoolId, school.id), eq(grades.id, body.gradeId)))
      .limit(1)
    if (grade) {
      filterParts.push(`Class: ${grade.name}`)
    }
  }
  if (body.sectionId) {
    const [section] = await getDb()
      .select({ name: sections.name })
      .from(sections)
      .where(and(eq(sections.schoolId, school.id), eq(sections.id, body.sectionId)))
      .limit(1)
    if (section) {
      filterParts.push(`Section: ${section.name}`)
    }
  }
  if (body.enrollmentId) {
    const [row] = await getDb()
      .select({ displayName: students.displayName, rollNumber: studentEnrollments.rollNumber })
      .from(studentEnrollments)
      .innerJoin(students, eq(students.id, studentEnrollments.studentId))
      .where(and(eq(studentEnrollments.schoolId, school.id), eq(studentEnrollments.id, body.enrollmentId)))
      .limit(1)
    if (row) {
      filterParts.push(`Student: ${row.displayName} (Roll ${row.rollNumber})`)
    }
  }
  const filterSummary = filterParts.length > 0 ? filterParts.join(" · ") : "All classes and sections"

  const sessionConditions = studentSessionConditions(school.id, body)

  const gradeJoin =
    body.gradeId && !body.sectionId
      ? and(...sessionConditions, eq(sections.gradeId, body.gradeId))
      : and(...sessionConditions)

  const enrollmentFilters = [
    eq(studentEnrollments.academicYearId, body.academicYearId),
    eq(studentEnrollments.schoolId, school.id),
  ]
  if (body.enrollmentId) {
    enrollmentFilters.push(eq(studentEnrollments.id, body.enrollmentId))
  }
  if (body.gradeId) {
    enrollmentFilters.push(eq(studentEnrollments.gradeId, body.gradeId))
  }
  if (body.sectionId) {
    enrollmentFilters.push(eq(studentEnrollments.sectionId, body.sectionId))
  }
  const enrollmentJoin = and(eq(attendanceRecords.studentEnrollmentId, studentEnrollments.id), ...enrollmentFilters)

  let detailRows: AttendanceDetailRow[] | null = null
  let aggregateRows: AttendanceAggregateRow[] | null = null

  if (isDetail) {
    const rows = await getDb()
      .select({
        date: attendanceSessions.attendanceDate,
        gradeName: grades.name,
        sectionName: sections.name,
        studentName: students.displayName,
        admissionNumber: students.admissionNumber,
        rollNumber: studentEnrollments.rollNumber,
        status: attendanceRecords.status,
        remarks: attendanceRecords.note,
      })
      .from(attendanceRecords)
      .innerJoin(attendanceSessions, eq(attendanceRecords.sessionId, attendanceSessions.id))
      .innerJoin(studentEnrollments, enrollmentJoin)
      .innerJoin(students, eq(students.id, studentEnrollments.studentId))
      .innerJoin(sections, eq(sections.id, attendanceSessions.sectionId))
      .innerJoin(grades, eq(grades.id, sections.gradeId))
      .where(gradeJoin)
      .orderBy(asc(attendanceSessions.attendanceDate), asc(grades.name), asc(sections.name), asc(studentEnrollments.rollNumber))

    detailRows = rows.map((row) => ({
      academicYear: year.name,
      date: row.date,
      dateDisplay: formatExportDate(row.date),
      gradeName: row.gradeName,
      sectionName: row.sectionName,
      studentName: row.studentName,
      admissionNumber: row.admissionNumber,
      rollNumber: row.rollNumber,
      teacherName: null,
      employeeId: null,
      departmentName: null,
      status: row.status as AttendanceRecordStatus,
      statusLabel: ATTENDANCE_STATUS_LABELS[row.status as AttendanceRecordStatus],
      remarks: row.remarks,
    }))
  } else if (body.reportType === "monthly_summary") {
    const rows = await getDb()
      .select({
        monthKey: sql<string>`to_char(${attendanceSessions.attendanceDate}::date, 'YYYY-MM')`,
        marked: sql<number>`count(${attendanceRecords.id})::int`,
        present: sql<number>`count(*) filter (where ${attendanceRecords.status} in (${presentSql}))::int`,
        fullPresent: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'present')::int`,
        halfPresent: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'half_day')::int`,
        late: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'late')::int`,
        absent: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'absent')::int`,
        leave: sql<number>`count(*) filter (where ${attendanceRecords.status} in ('leave', 'excused'))::int`,
        sessionDays: sql<number>`count(distinct ${attendanceSessions.attendanceDate})::int`,
      })
      .from(attendanceRecords)
      .innerJoin(attendanceSessions, eq(attendanceRecords.sessionId, attendanceSessions.id))
      .innerJoin(studentEnrollments, enrollmentJoin)
      .innerJoin(sections, eq(sections.id, attendanceSessions.sectionId))
      .where(body.gradeId && !body.sectionId ? and(gradeJoin, eq(sections.gradeId, body.gradeId)) : gradeJoin)
      .groupBy(sql`to_char(${attendanceSessions.attendanceDate}::date, 'YYYY-MM')`)
      .orderBy(sql`to_char(${attendanceSessions.attendanceDate}::date, 'YYYY-MM')`)

    const monthSchoolDays = new Map<string, number>()
    for (const key of monthKeysBetween(body.fromDate, body.toDate)) {
      monthSchoolDays.set(
        key,
        ctx.schoolDays.filter((d) => d.startsWith(key)).length,
      )
    }

    aggregateRows = rows.map((row) => ({
      groupLabel: row.monthKey,
      gradeName: null,
      sectionName: null,
      monthKey: row.monthKey,
      applicableSchoolDays: monthSchoolDays.get(row.monthKey) ?? row.sessionDays,
      markedDays: row.sessionDays,
      fullPresent: row.fullPresent,
      halfPresent: row.halfPresent,
      late: row.late,
      absent: row.absent,
      leave: row.leave,
      presentTotal: row.present,
      attendancePercentage: attendancePercentage(row.marked, row.present),
    }))
  } else if (body.reportType === "student_wise") {
    const rows = await getDb()
      .select({
        enrollmentId: studentEnrollments.id,
        studentName: students.displayName,
        admissionNumber: students.admissionNumber,
        rollNumber: studentEnrollments.rollNumber,
        gradeName: grades.name,
        sectionName: sections.name,
        marked: sql<number>`count(${attendanceRecords.id})::int`,
        present: sql<number>`count(*) filter (where ${attendanceRecords.status} in (${presentSql}))::int`,
        fullPresent: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'present')::int`,
        halfPresent: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'half_day')::int`,
        late: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'late')::int`,
        absent: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'absent')::int`,
        leave: sql<number>`count(*) filter (where ${attendanceRecords.status} in ('leave', 'excused'))::int`,
        sessionDays: sql<number>`count(distinct ${attendanceSessions.attendanceDate})::int`,
      })
      .from(attendanceRecords)
      .innerJoin(attendanceSessions, eq(attendanceRecords.sessionId, attendanceSessions.id))
      .innerJoin(studentEnrollments, enrollmentJoin)
      .innerJoin(students, eq(students.id, studentEnrollments.studentId))
      .innerJoin(sections, eq(sections.id, studentEnrollments.sectionId))
      .innerJoin(grades, eq(grades.id, studentEnrollments.gradeId))
      .where(gradeJoin)
      .groupBy(
        studentEnrollments.id,
        students.displayName,
        students.admissionNumber,
        studentEnrollments.rollNumber,
        grades.name,
        sections.name,
      )
      .orderBy(asc(grades.name), asc(sections.name), asc(studentEnrollments.rollNumber))

    aggregateRows = rows.map((row) => ({
      groupLabel: `${row.studentName} (Roll ${row.rollNumber})`,
      gradeName: row.gradeName,
      sectionName: row.sectionName,
      monthKey: null,
      applicableSchoolDays: ctx.schoolDays.length,
      markedDays: row.sessionDays,
      fullPresent: row.fullPresent,
      halfPresent: row.halfPresent,
      late: row.late,
      absent: row.absent,
      leave: row.leave,
      presentTotal: row.present,
      attendancePercentage: attendancePercentage(row.marked, row.present),
    }))
  } else if (body.reportType === "class_wise") {
    const rows = await getDb()
      .select({
        gradeName: grades.name,
        sectionName: sections.name,
        marked: sql<number>`count(${attendanceRecords.id})::int`,
        present: sql<number>`count(*) filter (where ${attendanceRecords.status} in (${presentSql}))::int`,
        fullPresent: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'present')::int`,
        halfPresent: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'half_day')::int`,
        late: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'late')::int`,
        absent: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'absent')::int`,
        leave: sql<number>`count(*) filter (where ${attendanceRecords.status} in ('leave', 'excused'))::int`,
        sessionDays: sql<number>`count(distinct ${attendanceSessions.attendanceDate})::int`,
      })
      .from(attendanceRecords)
      .innerJoin(attendanceSessions, eq(attendanceRecords.sessionId, attendanceSessions.id))
      .innerJoin(studentEnrollments, enrollmentJoin)
      .innerJoin(sections, eq(sections.id, attendanceSessions.sectionId))
      .innerJoin(grades, eq(grades.id, sections.gradeId))
      .where(body.gradeId && !body.sectionId ? and(gradeJoin, eq(sections.gradeId, body.gradeId)) : gradeJoin)
      .groupBy(grades.name, sections.name)
      .orderBy(asc(grades.name), asc(sections.name))

    aggregateRows = rows.map((row) => ({
      groupLabel: `${row.gradeName} · ${row.sectionName}`,
      gradeName: row.gradeName,
      sectionName: row.sectionName,
      monthKey: null,
      applicableSchoolDays: ctx.schoolDays.length,
      markedDays: row.sessionDays,
      fullPresent: row.fullPresent,
      halfPresent: row.halfPresent,
      late: row.late,
      absent: row.absent,
      leave: row.leave,
      presentTotal: row.present,
      attendancePercentage: attendancePercentage(row.marked, row.present),
    }))
  }

  const totals = await getDb()
    .select({
      marked: sql<number>`count(${attendanceRecords.id})::int`,
      present: sql<number>`count(*) filter (where ${attendanceRecords.status} in (${presentSql}))::int`,
    })
    .from(attendanceRecords)
    .innerJoin(attendanceSessions, eq(attendanceRecords.sessionId, attendanceSessions.id))
    .innerJoin(studentEnrollments, enrollmentJoin)
    .innerJoin(sections, eq(sections.id, attendanceSessions.sectionId))
    .where(body.gradeId && !body.sectionId ? and(gradeJoin, eq(sections.gradeId, body.gradeId)) : gradeJoin)

  const markedRecords = totals[0]?.marked ?? 0
  const presentRecords = totals[0]?.present ?? 0
  const recordCount = isDetail ? (detailRows?.length ?? 0) : (aggregateRows?.length ?? 0)

  const preview: AttendanceExportPreview = {
    recordCount,
    reportTitle,
    academicYearName: year.name,
    fromDate: body.fromDate,
    toDate: body.toDate,
    fromDateDisplay: formatExportDate(body.fromDate),
    toDateDisplay: formatExportDate(body.toDate),
    filterSummary,
    formatLabel,
    applicableSchoolDays: ctx.schoolDays.length,
    summary: {
      markedRecords,
      presentRecords,
      attendancePercentage: attendancePercentage(markedRecords, presentRecords),
    },
  }

  return {
    preview,
    detailRows,
    aggregateRows,
    isDetailReport: isDetail,
  }
}

export async function loadTeacherAttendanceExport(
  school: ResolvedSchool,
  body: TeacherAttendanceExportRequest,
  reportTitle: string,
  formatLabel: string,
): Promise<AttendanceExportDataset> {
  await assertTeacherExportScope(school, body)
  const year = await resolveYear(school.id, body.academicYearId)
  const ctx = await resolveAnalyticsContext(school, {
    academicYearId: body.academicYearId,
    fromDate: body.fromDate,
    toDate: body.toDate,
  })

  const isDetail = body.reportType === "daily" || body.reportType === "date_range"
  const filterParts: string[] = []
  if (body.departmentId) {
    const [dept] = await getDb()
      .select({ name: schoolDepartments.name })
      .from(schoolDepartments)
      .where(and(eq(schoolDepartments.schoolId, school.id), eq(schoolDepartments.id, body.departmentId)))
      .limit(1)
    if (dept) {
      filterParts.push(`Department: ${dept.name}`)
    }
  }
  if (body.staffProfileId) {
    const [teacher] = await getDb()
      .select({ displayName: staffProfiles.displayName, employeeId: staffProfiles.employeeId })
      .from(staffProfiles)
      .where(and(eq(staffProfiles.schoolId, school.id), eq(staffProfiles.id, body.staffProfileId)))
      .limit(1)
    if (teacher) {
      filterParts.push(`Teacher: ${teacher.displayName} (${teacher.employeeId})`)
    }
  }
  const filterSummary = filterParts.length > 0 ? filterParts.join(" · ") : "All teachers"

  const staffConditions = [eq(attendanceRecords.staffProfileId, staffProfiles.id), eq(staffProfiles.schoolId, school.id)]
  if (body.staffProfileId) {
    staffConditions.push(eq(staffProfiles.id, body.staffProfileId))
  }
  if (body.departmentId) {
    staffConditions.push(eq(staffProfiles.departmentId, body.departmentId))
  }

  const sessionWhere = and(...teacherSessionConditions(school.id, body))

  let detailRows: AttendanceDetailRow[] | null = null
  let aggregateRows: AttendanceAggregateRow[] | null = null

  if (isDetail) {
    const rows = await getDb()
      .select({
        date: attendanceSessions.attendanceDate,
        teacherName: staffProfiles.displayName,
        employeeId: staffProfiles.employeeId,
        departmentName: schoolDepartments.name,
        status: attendanceRecords.status,
        remarks: attendanceRecords.note,
      })
      .from(attendanceRecords)
      .innerJoin(attendanceSessions, eq(attendanceRecords.sessionId, attendanceSessions.id))
      .innerJoin(staffProfiles, and(...staffConditions))
      .leftJoin(schoolDepartments, eq(schoolDepartments.id, staffProfiles.departmentId))
      .where(sessionWhere)
      .orderBy(asc(attendanceSessions.attendanceDate), asc(staffProfiles.displayName))

    detailRows = rows.map((row) => ({
      academicYear: year.name,
      date: row.date,
      dateDisplay: formatExportDate(row.date),
      gradeName: null,
      sectionName: null,
      studentName: null,
      admissionNumber: null,
      rollNumber: null,
      teacherName: row.teacherName,
      employeeId: row.employeeId,
      departmentName: row.departmentName,
      status: row.status as AttendanceRecordStatus,
      statusLabel: ATTENDANCE_STATUS_LABELS[row.status as AttendanceRecordStatus],
      remarks: row.remarks,
    }))
  } else if (body.reportType === "monthly_summary") {
    const rows = await getDb()
      .select({
        monthKey: sql<string>`to_char(${attendanceSessions.attendanceDate}::date, 'YYYY-MM')`,
        marked: sql<number>`count(${attendanceRecords.id})::int`,
        present: sql<number>`count(*) filter (where ${attendanceRecords.status} in (${presentSql}))::int`,
        fullPresent: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'present')::int`,
        halfPresent: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'half_day')::int`,
        late: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'late')::int`,
        absent: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'absent')::int`,
        leave: sql<number>`count(*) filter (where ${attendanceRecords.status} in ('leave', 'excused'))::int`,
        sessionDays: sql<number>`count(distinct ${attendanceSessions.attendanceDate})::int`,
      })
      .from(attendanceRecords)
      .innerJoin(attendanceSessions, eq(attendanceRecords.sessionId, attendanceSessions.id))
      .innerJoin(staffProfiles, and(...staffConditions))
      .where(sessionWhere)
      .groupBy(sql`to_char(${attendanceSessions.attendanceDate}::date, 'YYYY-MM')`)
      .orderBy(sql`to_char(${attendanceSessions.attendanceDate}::date, 'YYYY-MM')`)

    const monthSchoolDays = new Map<string, number>()
    for (const key of monthKeysBetween(body.fromDate, body.toDate)) {
      monthSchoolDays.set(key, ctx.schoolDays.filter((d) => d.startsWith(key)).length)
    }

    aggregateRows = rows.map((row) => ({
      groupLabel: row.monthKey,
      gradeName: null,
      sectionName: null,
      monthKey: row.monthKey,
      applicableSchoolDays: monthSchoolDays.get(row.monthKey) ?? row.sessionDays,
      markedDays: row.sessionDays,
      fullPresent: row.fullPresent,
      halfPresent: row.halfPresent,
      late: row.late,
      absent: row.absent,
      leave: row.leave,
      presentTotal: row.present,
      attendancePercentage: attendancePercentage(row.marked, row.present),
    }))
  } else if (body.reportType === "teacher_wise") {
    const rows = await getDb()
      .select({
        teacherName: staffProfiles.displayName,
        employeeId: staffProfiles.employeeId,
        departmentName: schoolDepartments.name,
        marked: sql<number>`count(${attendanceRecords.id})::int`,
        present: sql<number>`count(*) filter (where ${attendanceRecords.status} in (${presentSql}))::int`,
        fullPresent: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'present')::int`,
        halfPresent: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'half_day')::int`,
        late: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'late')::int`,
        absent: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'absent')::int`,
        leave: sql<number>`count(*) filter (where ${attendanceRecords.status} in ('leave', 'excused'))::int`,
        sessionDays: sql<number>`count(distinct ${attendanceSessions.attendanceDate})::int`,
      })
      .from(attendanceRecords)
      .innerJoin(attendanceSessions, eq(attendanceRecords.sessionId, attendanceSessions.id))
      .innerJoin(staffProfiles, and(...staffConditions))
      .leftJoin(schoolDepartments, eq(schoolDepartments.id, staffProfiles.departmentId))
      .where(sessionWhere)
      .groupBy(staffProfiles.displayName, staffProfiles.employeeId, schoolDepartments.name)
      .orderBy(asc(staffProfiles.displayName))

    aggregateRows = rows.map((row) => ({
      groupLabel: `${row.teacherName} (${row.employeeId})`,
      gradeName: null,
      sectionName: null,
      monthKey: null,
      applicableSchoolDays: ctx.schoolDays.length,
      markedDays: row.sessionDays,
      fullPresent: row.fullPresent,
      halfPresent: row.halfPresent,
      late: row.late,
      absent: row.absent,
      leave: row.leave,
      presentTotal: row.present,
      attendancePercentage: attendancePercentage(row.marked, row.present),
    }))
  }

  const totals = await getDb()
    .select({
      marked: sql<number>`count(${attendanceRecords.id})::int`,
      present: sql<number>`count(*) filter (where ${attendanceRecords.status} in (${presentSql}))::int`,
    })
    .from(attendanceRecords)
    .innerJoin(attendanceSessions, eq(attendanceRecords.sessionId, attendanceSessions.id))
    .innerJoin(staffProfiles, and(...staffConditions))
    .where(sessionWhere)

  const markedRecords = totals[0]?.marked ?? 0
  const presentRecords = totals[0]?.present ?? 0
  const recordCount = isDetail ? (detailRows?.length ?? 0) : (aggregateRows?.length ?? 0)

  const preview: AttendanceExportPreview = {
    recordCount,
    reportTitle,
    academicYearName: year.name,
    fromDate: body.fromDate,
    toDate: body.toDate,
    fromDateDisplay: formatExportDate(body.fromDate),
    toDateDisplay: formatExportDate(body.toDate),
    filterSummary,
    formatLabel,
    applicableSchoolDays: ctx.schoolDays.length,
    summary: {
      markedRecords,
      presentRecords,
      attendancePercentage: attendancePercentage(markedRecords, presentRecords),
    },
  }

  return {
    preview,
    detailRows,
    aggregateRows,
    isDetailReport: isDetail,
  }
}

export async function loadSchoolExportName(schoolId: string): Promise<string> {
  const [row] = await getDb().select({ name: schools.name }).from(schools).where(eq(schools.id, schoolId)).limit(1)
  return row?.name ?? "School"
}