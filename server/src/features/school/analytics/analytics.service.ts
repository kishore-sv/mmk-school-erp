import { and, eq, gte, inArray, lte, sql } from "drizzle-orm"
import type { z } from "zod"

import { getDb } from "../../../db"
import { grades, sections, studentEnrollments, students } from "../../../db/schema"
import { attendanceRecords, attendanceSessions } from "../../../db/schema/attendance"
import {
  examinationPublications,
  examinations,
} from "../../../db/schema/examination"
import { schoolDepartments, staffProfiles, teacherSubjectAssignments } from "../../../db/schema/people-management"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { todayInSchoolTimezone } from "../../../lib/school-dates"
import { ApiError } from "../../platform/errors"
import type { EffectivePermissions } from "../authorization/authorization.service"
import { getAdmissionDashboard } from "../admissions/admission-dashboard.service"
import { resultStatusFromPercentage } from "../examination/grading-calc"
import type { analyticsQuerySchema } from "./analytics.schemas"
import {
  assertGradeInScope,
  assertSectionInScope,
  ATTENDANCE_PRESENT_STATUSES,
  enrollmentFilterConditions,
  METRIC_DEFINITIONS,
  monthKeysBetween,
  previousPeriodBounds,
  resolveAnalyticsContext,
} from "./analytics.helpers"

type AnalyticsQuery = z.infer<typeof analyticsQuerySchema>

function canRead(permissions: EffectivePermissions, resource: string): boolean {
  return permissions.isSuperAdmin || Boolean(permissions.pages[resource]?.read)
}

function requireAnalytics(permissions: EffectivePermissions, resource = "reports.analytics") {
  if (!canRead(permissions, resource)) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to school analytics.")
  }
}

function basePayload(ctx: Awaited<ReturnType<typeof resolveAnalyticsContext>>) {
  return {
    academicYearId: ctx.year.id,
    fromDate: ctx.fromDate,
    toDate: ctx.toDate,
    generatedAt: new Date().toISOString(),
    definitions: METRIC_DEFINITIONS,
  }
}

type EnrollmentStatus = typeof studentEnrollments.$inferSelect.status

async function countEnrollmentsByStatus(
  schoolId: string,
  query: AnalyticsQuery,
  statuses?: EnrollmentStatus[],
) {
  const db = getDb()
  const conditions = [...enrollmentFilterConditions(schoolId, query)]
  if (statuses?.length === 1) {
    conditions.push(eq(studentEnrollments.status, statuses[0]!))
  } else if (statuses && statuses.length > 1) {
    conditions.push(inArray(studentEnrollments.status, statuses))
  }
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(studentEnrollments)
    .where(and(...conditions))
  return row?.count ?? 0
}

async function attendanceAggregates(
  schoolId: string,
  query: AnalyticsQuery,
  fromDate: string,
  toDate: string,
  gradeId?: string,
  sectionId?: string,
) {
  const presentSql = sql.join(
    ATTENDANCE_PRESENT_STATUSES.map((s) => sql`${s}`),
    sql`, `,
  )
  const sessionConditions = [
    eq(attendanceSessions.schoolId, schoolId),
    eq(attendanceSessions.academicYearId, query.academicYearId),
    eq(attendanceSessions.sessionKind, "student_section"),
    eq(attendanceSessions.status, "submitted"),
    gte(attendanceSessions.attendanceDate, fromDate),
    lte(attendanceSessions.attendanceDate, toDate),
  ]
  if (sectionId) {
    sessionConditions.push(eq(attendanceSessions.sectionId, sectionId))
  }

  const baseQuery = getDb()
    .select({
      total: sql<number>`count(${attendanceRecords.id})::int`,
      present: sql<number>`count(*) filter (where ${attendanceRecords.status} in (${presentSql}))::int`,
      absent: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'absent')::int`,
      late: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'late')::int`,
      leave: sql<number>`count(*) filter (where ${attendanceRecords.status} in ('leave', 'excused'))::int`,
      halfDay: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'half_day')::int`,
    })
    .from(attendanceRecords)
    .innerJoin(attendanceSessions, eq(attendanceRecords.sessionId, attendanceSessions.id))

  const [totals] =
    gradeId && !sectionId
      ? await baseQuery
          .innerJoin(sections, eq(sections.id, attendanceSessions.sectionId))
          .where(and(...sessionConditions, eq(sections.gradeId, gradeId)))
      : await baseQuery.where(and(...sessionConditions))

  return totals ?? { total: 0, present: 0, absent: 0, late: 0, leave: 0, halfDay: 0 }
}

function attendancePercentageFromTotals(totals: { total: number; present: number }) {
  if (totals.total <= 0) {
    return null
  }
  return Math.round((totals.present / totals.total) * 1000) / 10
}

export async function getAnalyticsOverview(
  school: ResolvedSchool,
  permissions: EffectivePermissions,
  query: AnalyticsQuery,
) {
  requireAnalytics(permissions)
  await assertGradeInScope(school.id, query)
  await assertSectionInScope(school.id, query)
  const ctx = await resolveAnalyticsContext(school, query)
  const db = getDb()
  const today = todayInSchoolTimezone()

  const [
    enrolledStudents,
    newlyAdmittedStudents,
    archivedOrWithdrawnStudents,
    activeTeachers,
    newTeachers,
    activeSections,
    upcomingExaminations,
  ] = await Promise.all([
    countEnrollmentsByStatus(school.id, query, ["active"]),
    (async () => {
      const conditions = [
        ...enrollmentFilterConditions(school.id, query),
        gte(studentEnrollments.enrolledOn, ctx.fromDate),
        lte(studentEnrollments.enrolledOn, ctx.toDate),
      ]
      const [row] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(studentEnrollments)
        .where(and(...conditions))
      return row?.count ?? 0
    })(),
    countEnrollmentsByStatus(school.id, query, [
      "withdrawn",
      "transferred",
      "archived",
      "completed",
    ]),
    (async () => {
      const [row] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(staffProfiles)
        .where(
          and(
            eq(staffProfiles.schoolId, school.id),
            eq(staffProfiles.status, "active"),
            inArray(staffProfiles.employmentStatus, ["active", "on_leave"]),
          ),
        )
      return row?.count ?? 0
    })(),
    (async () => {
      const [row] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(staffProfiles)
        .where(
          and(
            eq(staffProfiles.schoolId, school.id),
            eq(staffProfiles.status, "active"),
            gte(staffProfiles.joiningDate, ctx.fromDate),
            lte(staffProfiles.joiningDate, ctx.toDate),
          ),
        )
      return row?.count ?? 0
    })(),
    (async () => {
      const sectionConditions = [
        eq(sections.schoolId, school.id),
        eq(sections.academicYearId, query.academicYearId),
        eq(sections.status, "active"),
      ]
      if (query.gradeId) {
        sectionConditions.push(eq(sections.gradeId, query.gradeId))
      }
      if (query.sectionId) {
        sectionConditions.push(eq(sections.id, query.sectionId))
      }
      const [row] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(sections)
        .where(and(...sectionConditions))
      return row?.count ?? 0
    })(),
    canRead(permissions, "examination.examinations")
      ? (async () => {
          const examConditions = [
            eq(examinations.schoolId, school.id),
            eq(examinations.academicYearId, query.academicYearId),
            inArray(examinations.status, ["scheduled", "ongoing", "marks_entry_open"]),
            sql`coalesce(${examinations.examStartDate}, ${examinations.examEndDate}, ${today}) >= ${today}`,
          ]
          if (query.gradeId) {
            examConditions.push(eq(examinations.gradeId, query.gradeId))
          }
          if (query.sectionId) {
            examConditions.push(eq(examinations.sectionId, query.sectionId))
          }
          const [row] = await db
            .select({ count: sql<number>`count(*)::int` })
            .from(examinations)
            .where(and(...examConditions))
          return row?.count ?? 0
        })()
      : Promise.resolve(null),
  ])

  let todayAttendance: {
    percentage: number | null
    present: number
    absent: number
    marked: number
  } | null = null

  if (canRead(permissions, "attendance.students") && ctx.isSchoolDay(today)) {
    const totals = await attendanceAggregates(
      school.id,
      query,
      today,
      today,
      query.gradeId,
      query.sectionId,
    )
    todayAttendance = {
      percentage: attendancePercentageFromTotals(totals),
      present: totals.present,
      absent: totals.absent,
      marked: totals.total,
    }
  }

  const prev = previousPeriodBounds(ctx.fromDate, ctx.toDate)
  let newlyAdmittedComparison: { previous: number; changePercent: number | null } | null = null
  if (prev) {
    const conditions = [
      ...enrollmentFilterConditions(school.id, query),
      gte(studentEnrollments.enrolledOn, prev.from),
      lte(studentEnrollments.enrolledOn, prev.to),
    ]
    const [row] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(studentEnrollments)
      .where(and(...conditions))
    const previous = row?.count ?? 0
    newlyAdmittedComparison = {
      previous,
      changePercent:
        previous > 0
          ? Math.round(((newlyAdmittedStudents - previous) / previous) * 1000) / 10
          : newlyAdmittedStudents > 0
            ? null
            : null,
    }
  }

  return {
    ...basePayload(ctx),
    kpis: {
      enrolledStudents,
      newlyAdmittedStudents,
      newlyAdmittedComparison,
      archivedOrWithdrawnStudents,
      activeTeachers,
      newTeachers,
      activeSections,
      upcomingExaminations,
      todayAttendance,
    },
  }
}

export async function getAnalyticsStudents(
  school: ResolvedSchool,
  permissions: EffectivePermissions,
  query: AnalyticsQuery,
) {
  requireAnalytics(permissions)
  if (!canRead(permissions, "student.directory")) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to student analytics.")
  }
  await assertGradeInScope(school.id, query)
  await assertSectionInScope(school.id, query)
  const ctx = await resolveAnalyticsContext(school, query)
  const db = getDb()

  const trendRows = await db
    .select({
      month: sql<string>`to_char(${studentEnrollments.enrolledOn}, 'YYYY-MM')`,
      count: sql<number>`count(*)::int`,
    })
    .from(studentEnrollments)
    .where(
      and(
        ...enrollmentFilterConditions(school.id, query),
        gte(studentEnrollments.enrolledOn, ctx.fromDate),
        lte(studentEnrollments.enrolledOn, ctx.toDate),
      ),
    )
    .groupBy(sql`to_char(${studentEnrollments.enrolledOn}, 'YYYY-MM')`)
    .orderBy(sql`to_char(${studentEnrollments.enrolledOn}, 'YYYY-MM')`)

  const trendMap = new Map(trendRows.map((row) => [row.month, row.count]))
  const enrollmentTrend = monthKeysBetween(ctx.fromDate, ctx.toDate).map((month) => ({
    month,
    label: month,
    newEnrollments: trendMap.get(month) ?? 0,
  }))

  const byGradeRows = await db
    .select({
      gradeId: grades.id,
      gradeName: grades.name,
      count: sql<number>`count(*)::int`,
    })
    .from(studentEnrollments)
    .innerJoin(grades, eq(grades.id, studentEnrollments.gradeId))
    .where(and(...enrollmentFilterConditions(school.id, query), eq(studentEnrollments.status, "active")))
    .groupBy(grades.id, grades.name)
    .orderBy(grades.displayOrder, grades.name)

  let bySection: Array<{ sectionId: string; sectionName: string; gradeName: string; count: number }> = []
  if (query.gradeId) {
    const sectionRows = await db
      .select({
        sectionId: sections.id,
        sectionName: sections.name,
        gradeName: grades.name,
        count: sql<number>`count(*)::int`,
      })
      .from(studentEnrollments)
      .innerJoin(sections, eq(sections.id, studentEnrollments.sectionId))
      .innerJoin(grades, eq(grades.id, studentEnrollments.gradeId))
      .where(
        and(
          ...enrollmentFilterConditions(school.id, query),
          eq(studentEnrollments.status, "active"),
          eq(studentEnrollments.gradeId, query.gradeId),
        ),
      )
      .groupBy(sections.id, sections.name, grades.name)
      .orderBy(sections.name)

    bySection = sectionRows
  }

  const statusRows = await db
    .select({
      status: studentEnrollments.status,
      count: sql<number>`count(*)::int`,
    })
    .from(studentEnrollments)
    .where(and(...enrollmentFilterConditions(school.id, query)))
    .groupBy(studentEnrollments.status)

  const studentStatusRows = await db
    .select({
      status: students.status,
      count: sql<number>`count(distinct ${students.id})::int`,
    })
    .from(studentEnrollments)
    .innerJoin(students, eq(students.id, studentEnrollments.studentId))
    .where(and(...enrollmentFilterConditions(school.id, query)))
    .groupBy(students.status)

  return {
    ...basePayload(ctx),
    enrollmentTrend,
    studentsByGrade: byGradeRows,
    studentsBySection: bySection,
    enrollmentStatusDistribution: statusRows,
    studentRecordStatusDistribution: studentStatusRows,
  }
}

export async function getAnalyticsAttendance(
  school: ResolvedSchool,
  permissions: EffectivePermissions,
  query: AnalyticsQuery,
) {
  requireAnalytics(permissions)
  if (!canRead(permissions, "attendance.students")) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to attendance analytics.")
  }
  await assertGradeInScope(school.id, query)
  await assertSectionInScope(school.id, query)
  const ctx = await resolveAnalyticsContext(school, query)
  const db = getDb()
  const presentSql = sql.join(
    ATTENDANCE_PRESENT_STATUSES.map((s) => sql`${s}`),
    sql`, `,
  )

  const sessionConditions = [
    eq(attendanceSessions.schoolId, school.id),
    eq(attendanceSessions.academicYearId, query.academicYearId),
    eq(attendanceSessions.sessionKind, "student_section"),
    eq(attendanceSessions.status, "submitted"),
    gte(attendanceSessions.attendanceDate, ctx.fromDate),
    lte(attendanceSessions.attendanceDate, ctx.toDate),
  ]
  if (query.sectionId) {
    sessionConditions.push(eq(attendanceSessions.sectionId, query.sectionId))
  }

  const dailyRows = await db
    .select({
      date: attendanceSessions.attendanceDate,
      total: sql<number>`count(${attendanceRecords.id})::int`,
      present: sql<number>`count(*) filter (where ${attendanceRecords.status} in (${presentSql}))::int`,
    })
    .from(attendanceRecords)
    .innerJoin(attendanceSessions, eq(attendanceRecords.sessionId, attendanceSessions.id))
    .innerJoin(sections, eq(sections.id, attendanceSessions.sectionId))
    .where(
      and(
        ...sessionConditions,
        query.gradeId ? eq(sections.gradeId, query.gradeId) : sql`true`,
      ),
    )
    .groupBy(attendanceSessions.attendanceDate)
    .orderBy(attendanceSessions.attendanceDate)

  const dailyTrend = dailyRows
    .filter((row) => ctx.isSchoolDay(row.date))
    .map((row) => ({
      date: row.date,
      percentage: row.total > 0 ? Math.round((row.present / row.total) * 1000) / 10 : null,
      marked: row.total,
    }))

  const totals = await attendanceAggregates(
    school.id,
    query,
    ctx.fromDate,
    ctx.toDate,
    query.gradeId,
    query.sectionId,
  )

  const distributionFixed = [
    {
      status: "present",
      count: Math.max(0, totals.present - totals.late - totals.halfDay),
      label: "Present",
    },
    { status: "late", count: totals.late, label: "Late" },
    { status: "half_day", count: totals.halfDay, label: "Half day" },
    { status: "absent", count: totals.absent, label: "Absent" },
    { status: "leave", count: totals.leave, label: "Leave / excused" },
  ].filter((row) => row.count > 0)

  const gradeRows = await db
    .select({
      gradeId: grades.id,
      gradeName: grades.name,
      total: sql<number>`count(${attendanceRecords.id})::int`,
      present: sql<number>`count(*) filter (where ${attendanceRecords.status} in (${presentSql}))::int`,
    })
    .from(attendanceRecords)
    .innerJoin(attendanceSessions, eq(attendanceRecords.sessionId, attendanceSessions.id))
    .innerJoin(sections, eq(sections.id, attendanceSessions.sectionId))
    .innerJoin(grades, eq(grades.id, sections.gradeId))
    .where(and(...sessionConditions))
    .groupBy(grades.id, grades.name)
    .orderBy(grades.displayOrder, grades.name)

  const gradeWise = gradeRows.map((row) => ({
    gradeId: row.gradeId,
    gradeName: row.gradeName,
    percentage: row.total > 0 ? Math.round((row.present / row.total) * 1000) / 10 : null,
    marked: row.total,
  }))

  const withPct = gradeWise.filter((row) => row.percentage != null)
  const averageAttendance =
    totals.total > 0 ? attendancePercentageFromTotals(totals) : null

  const sorted = [...withPct].sort((a, b) => (a.percentage ?? 0) - (b.percentage ?? 0))

  return {
    ...basePayload(ctx),
    dailyTrend,
    distribution: distributionFixed,
    gradeWise,
    summary: {
      averageAttendancePercentage: averageAttendance,
      highestGrade: sorted.length ? sorted[sorted.length - 1] : null,
      lowestGrade: sorted.length ? sorted[0] : null,
      totalMarkedRecords: totals.total,
    },
  }
}

export async function getAnalyticsTeachers(
  school: ResolvedSchool,
  permissions: EffectivePermissions,
  query: AnalyticsQuery,
) {
  requireAnalytics(permissions)
  if (!canRead(permissions, "teacher.directory")) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to teacher analytics.")
  }
  const ctx = await resolveAnalyticsContext(school, query)
  const db = getDb()

  const byDepartment = await db
    .select({
      departmentId: schoolDepartments.id,
      departmentName: schoolDepartments.name,
      count: sql<number>`count(*)::int`,
    })
    .from(staffProfiles)
    .leftJoin(schoolDepartments, eq(schoolDepartments.id, staffProfiles.departmentId))
    .where(
      and(
        eq(staffProfiles.schoolId, school.id),
        eq(staffProfiles.status, "active"),
        inArray(staffProfiles.employmentStatus, ["active", "on_leave"]),
      ),
    )
    .groupBy(schoolDepartments.id, schoolDepartments.name)
    .orderBy(schoolDepartments.name)

  const [assignedRow] = await db
    .select({
      count: sql<number>`count(distinct ${teacherSubjectAssignments.staffId})::int`,
    })
    .from(teacherSubjectAssignments)
    .where(
      and(
        eq(teacherSubjectAssignments.schoolId, school.id),
        eq(teacherSubjectAssignments.academicYearId, query.academicYearId),
        eq(teacherSubjectAssignments.status, "active"),
      ),
    )

  const trendRows = await db
    .select({
      month: sql<string>`to_char(${staffProfiles.joiningDate}, 'YYYY-MM')`,
      count: sql<number>`count(*)::int`,
    })
    .from(staffProfiles)
    .where(
      and(
        eq(staffProfiles.schoolId, school.id),
        eq(staffProfiles.status, "active"),
        gte(staffProfiles.joiningDate, ctx.fromDate),
        lte(staffProfiles.joiningDate, ctx.toDate),
      ),
    )
    .groupBy(sql`to_char(${staffProfiles.joiningDate}, 'YYYY-MM')`)
    .orderBy(sql`to_char(${staffProfiles.joiningDate}, 'YYYY-MM')`)

  const trendMap = new Map(trendRows.map((row) => [row.month, row.count]))

  const teacherAttendanceAccessible = canRead(permissions, "attendance.teachers")
  let teacherAttendance: Awaited<ReturnType<typeof loadTeacherAttendanceAnalytics>> | null = null
  if (teacherAttendanceAccessible) {
    teacherAttendance = await loadTeacherAttendanceAnalytics(school.id, query.academicYearId, ctx)
  }

  return {
    ...basePayload(ctx),
    byDepartment: byDepartment.map((row) => ({
      departmentId: row.departmentId,
      departmentName: row.departmentName ?? "Unassigned",
      count: row.count,
    })),
    teachersWithClassAssignments: assignedRow?.count ?? 0,
    joiningTrend: monthKeysBetween(ctx.fromDate, ctx.toDate).map((month) => ({
      month,
      newTeachers: trendMap.get(month) ?? 0,
    })),
    teacherAttendance,
    teacherAttendanceAccessible,
  }
}

async function loadTeacherAttendanceAnalytics(
  schoolId: string,
  academicYearId: string,
  ctx: Awaited<ReturnType<typeof resolveAnalyticsContext>>,
) {
  const db = getDb()
  const presentSql = sql.join(
    ATTENDANCE_PRESENT_STATUSES.map((s) => sql`${s}`),
    sql`, `,
  )
  const sessionConditions = [
    eq(attendanceSessions.schoolId, schoolId),
    eq(attendanceSessions.academicYearId, academicYearId),
    eq(attendanceSessions.sessionKind, "teacher"),
    eq(attendanceSessions.status, "submitted"),
    gte(attendanceSessions.attendanceDate, ctx.fromDate),
    lte(attendanceSessions.attendanceDate, ctx.toDate),
  ]

  const dailyRows = await db
    .select({
      date: attendanceSessions.attendanceDate,
      total: sql<number>`count(${attendanceRecords.id})::int`,
      present: sql<number>`count(*) filter (where ${attendanceRecords.status} in (${presentSql}))::int`,
    })
    .from(attendanceRecords)
    .innerJoin(attendanceSessions, eq(attendanceRecords.sessionId, attendanceSessions.id))
    .where(and(...sessionConditions))
    .groupBy(attendanceSessions.attendanceDate)
    .orderBy(attendanceSessions.attendanceDate)

  const dailyTrend = dailyRows
    .filter((row) => ctx.isSchoolDay(row.date))
    .map((row) => ({
      date: row.date,
      percentage: row.total > 0 ? Math.round((row.present / row.total) * 1000) / 10 : null,
      marked: row.total,
    }))

  const [totals] = await db
    .select({
      total: sql<number>`count(${attendanceRecords.id})::int`,
      present: sql<number>`count(*) filter (where ${attendanceRecords.status} in (${presentSql}))::int`,
      absent: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'absent')::int`,
      late: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'late')::int`,
      leave: sql<number>`count(*) filter (where ${attendanceRecords.status} in ('leave', 'excused'))::int`,
      halfDay: sql<number>`count(*) filter (where ${attendanceRecords.status} = 'half_day')::int`,
    })
    .from(attendanceRecords)
    .innerJoin(attendanceSessions, eq(attendanceRecords.sessionId, attendanceSessions.id))
    .where(and(...sessionConditions))

  const bucket = totals ?? { total: 0, present: 0, absent: 0, late: 0, leave: 0, halfDay: 0 }
  const distribution = [
    {
      status: "present",
      count: Math.max(0, bucket.present - bucket.late - bucket.halfDay),
      label: "Present",
    },
    { status: "late", count: bucket.late, label: "Late" },
    { status: "half_day", count: bucket.halfDay, label: "Half day" },
    { status: "absent", count: bucket.absent, label: "Absent" },
    { status: "leave", count: bucket.leave, label: "Leave / excused" },
  ].filter((row) => row.count > 0)

  return {
    dailyTrend,
    distribution,
    summary: {
      averageAttendancePercentage:
        bucket.total > 0 ? attendancePercentageFromTotals(bucket) : null,
      totalMarkedRecords: bucket.total,
    },
  }
}

export async function getAnalyticsAdmissions(
  school: ResolvedSchool,
  permissions: EffectivePermissions,
  query: AnalyticsQuery,
) {
  requireAnalytics(permissions)
  const ctx = await resolveAnalyticsContext(school, query)

  if (!canRead(permissions, "admission.applications")) {
    return { ...basePayload(ctx), available: false as const, reason: "Missing admission applications permission." }
  }

  const dashboard = await getAdmissionDashboard(school, permissions, {
    academicYearId: query.academicYearId,
    gradeId: query.gradeId,
    fromDate: ctx.fromDate,
    toDate: ctx.toDate,
    trendGranularity: "monthly",
  })

  return {
    ...basePayload(ctx),
    available: true as const,
    summary: dashboard.summary,
    statusDistribution: dashboard.statusDistribution,
    applicationTrends: dashboard.applicationTrends,
    enrollmentAnalytics: dashboard.enrollmentAnalytics,
  }
}

export async function getAnalyticsExaminations(
  school: ResolvedSchool,
  permissions: EffectivePermissions,
  query: AnalyticsQuery,
) {
  requireAnalytics(permissions)
  if (!canRead(permissions, "examination.examinations")) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to examination analytics.")
  }
  await assertGradeInScope(school.id, query)
  await assertSectionInScope(school.id, query)
  const ctx = await resolveAnalyticsContext(school, query)
  const db = getDb()
  const today = todayInSchoolTimezone()

  const examConditions = [
    eq(examinations.schoolId, school.id),
    eq(examinations.academicYearId, query.academicYearId),
  ]
  if (query.gradeId) {
    examConditions.push(eq(examinations.gradeId, query.gradeId))
  }
  if (query.sectionId) {
    examConditions.push(eq(examinations.sectionId, query.sectionId))
  }

  const statusRows = await db
    .select({
      status: examinations.status,
      count: sql<number>`count(*)::int`,
    })
    .from(examinations)
    .where(and(...examConditions))
    .groupBy(examinations.status)

  const [publishedReports] = await db
    .select({ count: sql<number>`count(distinct ${examinationPublications.examinationId})::int` })
    .from(examinationPublications)
    .innerJoin(examinations, eq(examinations.id, examinationPublications.examinationId))
    .where(
      and(
        eq(examinationPublications.schoolId, school.id),
        eq(examinationPublications.status, "published"),
        ...examConditions.slice(1),
      ),
    )

  const [upcoming] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(examinations)
    .where(
      and(
        ...examConditions,
        inArray(examinations.status, ["scheduled", "ongoing", "marks_entry_open"]),
        sql`coalesce(${examinations.examStartDate}, ${examinations.examEndDate}, ${today}) >= ${today}`,
      ),
    )

  const publications = await db
    .select({
      examinationId: examinationPublications.examinationId,
      passThreshold: examinationPublications.gradingPassPercentage,
      snapshot: examinationPublications.resultsSnapshot,
      gradeId: examinations.gradeId,
      gradeName: grades.name,
    })
    .from(examinationPublications)
    .innerJoin(examinations, eq(examinations.id, examinationPublications.examinationId))
    .innerJoin(grades, eq(grades.id, examinations.gradeId))
    .where(
      and(
        eq(examinationPublications.schoolId, school.id),
        eq(examinationPublications.status, "published"),
        ...examConditions.slice(1),
      ),
    )

  type SnapshotStudent = {
    percentage: number
    resultStatus: "pass" | "fail"
    subjects?: Array<{ subjectName: string; percentage: number }>
  }

  const gradePerformance = new Map<string, { gradeName: string; pass: number; total: number; pctSum: number }>()
  const subjectSums = new Map<string, { sum: number; count: number }>()

  for (const pub of publications) {
    const studentsList = (pub.snapshot as SnapshotStudent[]) ?? []
  if (!studentsList.length) {
      continue
    }
    const gKey = pub.gradeId
    const bucket = gradePerformance.get(gKey) ?? {
      gradeName: pub.gradeName,
      pass: 0,
      total: 0,
      pctSum: 0,
    }
    for (const student of studentsList) {
      bucket.total += 1
      bucket.pctSum += student.percentage ?? 0
      const pass =
        student.resultStatus === "pass" ||
        resultStatusFromPercentage(student.percentage ?? 0, pub.passThreshold) === "pass"
      if (pass) {
        bucket.pass += 1
      }
      for (const subj of student.subjects ?? []) {
        const subjBucket = subjectSums.get(subj.subjectName) ?? { sum: 0, count: 0 }
        subjBucket.sum += subj.percentage ?? 0
        subjBucket.count += 1
        subjectSums.set(subj.subjectName, subjBucket)
      }
    }
    gradePerformance.set(gKey, bucket)
  }

  const gradeWisePerformance = [...gradePerformance.entries()].map(([gradeId, bucket]) => ({
    gradeId,
    gradeName: bucket.gradeName,
    averagePercentage: bucket.total > 0 ? Math.round((bucket.pctSum / bucket.total) * 10) / 10 : null,
    passPercentage: bucket.total > 0 ? Math.round((bucket.pass / bucket.total) * 1000) / 10 : null,
    studentsWithResults: bucket.total,
  }))

  const subjectWiseAverage = [...subjectSums.entries()]
    .map(([subjectName, bucket]) => ({
      subjectName,
      averagePercentage:
        bucket.count > 0 ? Math.round((bucket.sum / bucket.count) * 10) / 10 : null,
    }))
    .sort((a, b) => a.subjectName.localeCompare(b.subjectName))

  let totalStudents = 0
  let totalPass = 0
  for (const bucket of gradePerformance.values()) {
    totalStudents += bucket.total
    totalPass += bucket.pass
  }

  return {
    ...basePayload(ctx),
    statusCounts: statusRows,
    publishedReportCards: publishedReports?.count ?? 0,
    upcomingExaminations: upcoming?.count ?? 0,
    studentsWithPublishedResults: totalStudents,
    overallPassPercentage:
      totalStudents > 0 ? Math.round((totalPass / totalStudents) * 1000) / 10 : null,
    gradeWisePerformance,
    subjectWiseAverage,
  }
}