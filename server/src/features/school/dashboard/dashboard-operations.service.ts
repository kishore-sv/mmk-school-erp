import { and, eq, gte, lte, sql } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  admissionApplications,
  admissionEnquiries,
  sections,
  studentEnrollments,
  transportRoutes,
  transportVehicles,
} from "../../../db/schema"
import { attendanceRecords, attendanceSessions } from "../../../db/schema/attendance"
import { todayInSchoolTimezone } from "../../../lib/school-dates"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { resolveAttendanceDayContext } from "../attendance/attendance-day-context"
import { correctionOverdue } from "../admissions/admissions.shared"
import type { EffectivePermissions } from "../authorization/authorization.service"
import { getFeeCollectionSummary } from "../fees/fee-summary.service"

export type DashboardAlert = {
  id: string
  severity: "warning" | "info"
  title: string
  detail: string | null
  href: string
}

export type DashboardOperations = {
  date: string
  alerts: DashboardAlert[]
  attendance: {
    schoolDay: boolean
    blockReason: string | null
    sectionsTotal: number
    sectionsSubmitted: number
    sectionsDraft: number
    sectionsNotStarted: number
    teacherSubmitted: boolean
    teacherDraft: boolean
    studentsMarked: number
    present: number
    absent: number
    late: number
    halfDay: number
    leave: number
    excused: number
  } | null
  admissions: {
    applicationsAwaitingReview: number
    correctionsPending: number
    correctionsOverdue: number
    awaitingEnrollment: number
    openEnquiries: number
    submittedToday: number
  } | null
  fees: {
    collectedTodayPaise: number
    paymentsTodayCount: number
    outstandingPaise: number
    activeAssignments: number
  } | null
  transport: {
    activeRoutes: number
    activeVehicles: number
  } | null
  students: {
    activeEnrollments: number
  } | null
}

function canRead(permissions: EffectivePermissions, resource: string) {
  return permissions.isSuperAdmin || Boolean(permissions.pages[resource]?.read)
}

async function loadAttendanceOperations(
  school: ResolvedSchool,
  academicYearId: string,
  date: string,
): Promise<DashboardOperations["attendance"]> {
  const context = await resolveAttendanceDayContext(school, academicYearId, date)
  const db = getDb()

  const [sectionCountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(sections)
    .where(
      and(
        eq(sections.schoolId, school.id),
        eq(sections.academicYearId, academicYearId),
        eq(sections.status, "active"),
      ),
    )
  const sectionsTotal = sectionCountRow?.count ?? 0

  const studentSessions = await db
    .select({
      sectionId: attendanceSessions.sectionId,
      status: attendanceSessions.status,
    })
    .from(attendanceSessions)
    .where(
      and(
        eq(attendanceSessions.schoolId, school.id),
        eq(attendanceSessions.academicYearId, academicYearId),
        eq(attendanceSessions.attendanceDate, date),
        eq(attendanceSessions.sessionKind, "student_section"),
      ),
    )

  let sectionsSubmitted = 0
  let sectionsDraft = 0
  for (const row of studentSessions) {
    if (row.status === "submitted") sectionsSubmitted += 1
    else if (row.status === "draft") sectionsDraft += 1
  }
  const sectionsNotStarted = Math.max(0, sectionsTotal - studentSessions.length)

  const [teacherSession] = await db
    .select({ status: attendanceSessions.status })
    .from(attendanceSessions)
    .where(
      and(
        eq(attendanceSessions.schoolId, school.id),
        eq(attendanceSessions.academicYearId, academicYearId),
        eq(attendanceSessions.attendanceDate, date),
        eq(attendanceSessions.sessionKind, "teacher"),
      ),
    )
    .limit(1)

  const statusTotals = {
    present: 0,
    absent: 0,
    late: 0,
    half_day: 0,
    leave: 0,
    excused: 0,
  }
  const statusRows = await db
    .select({
      status: attendanceRecords.status,
      count: sql<number>`count(*)::int`,
    })
    .from(attendanceRecords)
    .innerJoin(attendanceSessions, eq(attendanceRecords.sessionId, attendanceSessions.id))
    .where(
      and(
        eq(attendanceSessions.schoolId, school.id),
        eq(attendanceSessions.academicYearId, academicYearId),
        eq(attendanceSessions.attendanceDate, date),
        eq(attendanceSessions.sessionKind, "student_section"),
        eq(attendanceSessions.status, "submitted"),
      ),
    )
    .groupBy(attendanceRecords.status)

  for (const row of statusRows) {
    const key = row.status as keyof typeof statusTotals
    if (key in statusTotals) {
      statusTotals[key] += row.count
    }
  }

  const studentsMarked = Object.values(statusTotals).reduce((sum, value) => sum + value, 0)

  return {
    schoolDay: context.canMarkAttendance,
    blockReason: context.blockReason,
    sectionsTotal,
    sectionsSubmitted,
    sectionsDraft,
    sectionsNotStarted,
    teacherSubmitted: teacherSession?.status === "submitted",
    teacherDraft: teacherSession?.status === "draft",
    studentsMarked,
    present: statusTotals.present + statusTotals.half_day,
    absent: statusTotals.absent,
    late: statusTotals.late,
    halfDay: statusTotals.half_day,
    leave: statusTotals.leave,
    excused: statusTotals.excused,
  }
}

async function loadAdmissionsOperations(
  school: ResolvedSchool,
  academicYearId: string,
  date: string,
  permissions: EffectivePermissions,
): Promise<DashboardOperations["admissions"]> {
  const db = getDb()
  const appConditions = [
    eq(admissionApplications.schoolId, school.id),
    eq(admissionApplications.academicYearId, academicYearId),
  ]

  const statusRows = await db
    .select({
      status: admissionApplications.status,
      count: sql<number>`count(*)::int`,
    })
    .from(admissionApplications)
    .where(and(...appConditions))
    .groupBy(admissionApplications.status)

  const statusCounts = Object.fromEntries(statusRows.map((row) => [row.status, row.count])) as Record<
    string,
    number
  >

  const correctionRows = await db
    .select({
      correctionDeadline: admissionApplications.correctionDeadline,
      status: admissionApplications.status,
    })
    .from(admissionApplications)
    .where(and(...appConditions, eq(admissionApplications.status, "correction_required")))
  const correctionsOverdue = correctionRows.filter((row) => correctionOverdue(row)).length

  const dayStart = new Date(`${date}T00:00:00.000Z`)
  const dayEnd = new Date(`${date}T23:59:59.999Z`)
  const [submittedTodayRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(admissionApplications)
    .where(
      and(
        ...appConditions,
        sql`${admissionApplications.submittedAt} is not null`,
        gte(admissionApplications.submittedAt, dayStart),
        lte(admissionApplications.submittedAt, dayEnd),
      ),
    )

  let openEnquiries = 0
  if (canRead(permissions, "admission.enquiries")) {
    const [enquiryRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(admissionEnquiries)
      .where(and(eq(admissionEnquiries.schoolId, school.id), eq(admissionEnquiries.status, "open")))
    openEnquiries = enquiryRow?.count ?? 0
  }

  return {
    applicationsAwaitingReview: (statusCounts.submitted ?? 0) + (statusCounts.under_review ?? 0),
    correctionsPending: statusCounts.correction_required ?? 0,
    correctionsOverdue,
    awaitingEnrollment: statusCounts.accepted ?? 0,
    openEnquiries,
    submittedToday: submittedTodayRow?.count ?? 0,
  }
}

async function loadTransportOperations(school: ResolvedSchool): Promise<DashboardOperations["transport"]> {
  const db = getDb()
  const [routesRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(transportRoutes)
    .where(and(eq(transportRoutes.schoolId, school.id), eq(transportRoutes.status, "active")))
  const [vehiclesRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(transportVehicles)
    .where(and(eq(transportVehicles.schoolId, school.id), eq(transportVehicles.status, "active")))
  return {
    activeRoutes: routesRow?.count ?? 0,
    activeVehicles: vehiclesRow?.count ?? 0,
  }
}

async function loadStudentEnrollmentCount(school: ResolvedSchool, academicYearId: string) {
  const [row] = await getDb()
    .select({ count: sql<number>`count(*)::int` })
    .from(studentEnrollments)
    .where(
      and(
        eq(studentEnrollments.schoolId, school.id),
        eq(studentEnrollments.academicYearId, academicYearId),
        eq(studentEnrollments.status, "active"),
      ),
    )
  return row?.count ?? 0
}

function buildAlerts(operations: Omit<DashboardOperations, "alerts">): DashboardAlert[] {
  const alerts: DashboardAlert[] = []

  const attendance = operations.attendance
  if (attendance?.schoolDay) {
    if (attendance.sectionsNotStarted > 0 || attendance.sectionsDraft > 0) {
      const pending = attendance.sectionsNotStarted + attendance.sectionsDraft
      alerts.push({
        id: "attendance-sections-pending",
        severity: "warning",
        title: `${pending} class section${pending === 1 ? "" : "s"} still need attendance submitted`,
        detail: `${attendance.sectionsSubmitted} of ${attendance.sectionsTotal} sections submitted for today.`,
        href: "/attendance-management/students",
      })
    }
    if (!attendance.teacherSubmitted && !attendance.teacherDraft) {
      alerts.push({
        id: "attendance-teacher-not-started",
        severity: "warning",
        title: "Teacher attendance not marked for today",
        detail: null,
        href: "/attendance-management/teachers",
      })
    } else if (attendance.teacherDraft && !attendance.teacherSubmitted) {
      alerts.push({
        id: "attendance-teacher-draft",
        severity: "info",
        title: "Teacher attendance saved as draft",
        detail: "Submit the register when review is complete.",
        href: "/attendance-management/teachers",
      })
    }
  }

  const admissions = operations.admissions
  if (admissions) {
    if (admissions.correctionsOverdue > 0) {
      alerts.push({
        id: "admissions-corrections-overdue",
        severity: "warning",
        title: `${admissions.correctionsOverdue} application correction${admissions.correctionsOverdue === 1 ? "" : "s"} overdue`,
        detail: null,
        href: "/admission-management/applications",
      })
    }
    if (admissions.applicationsAwaitingReview > 0) {
      alerts.push({
        id: "admissions-awaiting-review",
        severity: "info",
        title: `${admissions.applicationsAwaitingReview} application${admissions.applicationsAwaitingReview === 1 ? "" : "s"} awaiting review`,
        detail: null,
        href: "/admission-management/applications",
      })
    }
    if (admissions.awaitingEnrollment > 0) {
      alerts.push({
        id: "admissions-awaiting-enrollment",
        severity: "info",
        title: `${admissions.awaitingEnrollment} accepted application${admissions.awaitingEnrollment === 1 ? "" : "s"} pending enrollment`,
        detail: null,
        href: "/admission-management/applications",
      })
    }
    if (admissions.openEnquiries > 0) {
      alerts.push({
        id: "admissions-open-enquiries",
        severity: "info",
        title: `${admissions.openEnquiries} open admission enquir${admissions.openEnquiries === 1 ? "y" : "ies"}`,
        detail: null,
        href: "/admission-management/enquiries",
      })
    }
  }

  const fees = operations.fees
  if (fees && fees.outstandingPaise > 0) {
    alerts.push({
      id: "fees-outstanding",
      severity: "info",
      title: "Outstanding fees on active assignments",
      detail: `${fees.activeAssignments} assignment${fees.activeAssignments === 1 ? "" : "s"} with balance due.`,
      href: "/fee-management/collections",
    })
  }

  return alerts.slice(0, 8)
}

export async function getDashboardOperations(
  school: ResolvedSchool,
  permissions: EffectivePermissions,
  activeYearId: string | null,
): Promise<DashboardOperations> {
  const date = todayInSchoolTimezone()

  const base: Omit<DashboardOperations, "alerts"> = {
    date,
    attendance: null,
    admissions: null,
    fees: null,
    transport: null,
    students: null,
  }

  if (!activeYearId) {
    return { ...base, alerts: [] }
  }

  const loads: Promise<void>[] = []

  if (canRead(permissions, "attendance.students") || canRead(permissions, "attendance.teachers")) {
    loads.push(
      loadAttendanceOperations(school, activeYearId, date).then((value) => {
        base.attendance = value
      }),
    )
  }

  if (canRead(permissions, "admission.applications")) {
    loads.push(
      loadAdmissionsOperations(school, activeYearId, date, permissions).then((value) => {
        base.admissions = value
      }),
    )
  }

  if (canRead(permissions, "fee.collections")) {
    loads.push(
      getFeeCollectionSummary(school, { academicYearId: activeYearId, fromDate: date, toDate: date }).then(
        (summary) => {
          base.fees = {
            collectedTodayPaise: summary.paymentsInPeriod.amountPaise,
            paymentsTodayCount: summary.paymentsInPeriod.count,
            outstandingPaise: summary.outstandingPaise,
            activeAssignments: summary.activeAssignments,
          }
        },
      ),
    )
  }

  if (canRead(permissions, "transport.routes") || canRead(permissions, "transport.vehicles")) {
    loads.push(
      loadTransportOperations(school).then((value) => {
        base.transport = value
      }),
    )
  }

  if (canRead(permissions, "student.directory")) {
    loads.push(
      loadStudentEnrollmentCount(school, activeYearId).then((count) => {
        base.students = { activeEnrollments: count }
      }),
    )
  }

  await Promise.all(loads)

  return {
    ...base,
    alerts: buildAlerts(base),
  }
}