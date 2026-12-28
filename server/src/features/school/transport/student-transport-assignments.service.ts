import { and, asc, count, desc, eq, ilike, inArray, or, sql } from "drizzle-orm"
import { alias } from "drizzle-orm/pg-core"

import { getDb } from "../../../db"
import {
  grades,
  guardianRelationships,
  parentProfiles,
  sections,
  studentEnrollments,
  students,
  studentTransportAssignments,
  transportRouteSchedules,
  transportRouteStops,
  transportRoutes,
  transportVehicles,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import { assertAcademicYear, assertGrade } from "../fees/fee.context"
import { formatArrivalTime12 } from "./transport-time"
import { getRoute } from "./transport-routes.service"
import type {
  StudentTransportAssign,
  StudentTransportListQuery,
  StudentTransportUpdate,
} from "./student-transport-assignments.schemas"

type Meta = { ipAddress: string | null; userAgent: string | null; correlationId: string | null }

function enrollmentWhere(schoolId: string, query: StudentTransportListQuery) {
  const clauses = [
    eq(studentEnrollments.schoolId, schoolId),
    eq(studentEnrollments.academicYearId, query.academicYearId),
    eq(studentEnrollments.gradeId, query.gradeId),
    eq(studentEnrollments.status, "active"),
  ]
  if (query.sectionId) {
    clauses.push(eq(studentEnrollments.sectionId, query.sectionId))
  }
  if (query.q) {
    const pattern = `%${query.q}%`
    clauses.push(
      or(
        ilike(students.displayName, pattern),
        ilike(students.admissionNumber, pattern),
        ilike(studentEnrollments.rollNumber, pattern),
      )!,
    )
  }
  return and(...clauses)
}

function sortClause(query: StudentTransportListQuery) {
  const dir = query.sortDir === "desc" ? desc : asc
  if (query.sort === "name") {
    return dir(students.displayName)
  }
  if (query.sort === "admission") {
    return dir(students.admissionNumber)
  }
  return dir(studentEnrollments.rollNumber)
}

async function assertSectionInScope(
  schoolId: string,
  academicYearId: string,
  gradeId: string,
  sectionId?: string,
) {
  await assertAcademicYear(schoolId, academicYearId)
  await assertGrade(schoolId, gradeId)
  if (!sectionId) {
    return
  }
  const db = getDb()
  const [section] = await db
    .select({ id: sections.id })
    .from(sections)
    .where(
      and(
        eq(sections.schoolId, schoolId),
        eq(sections.id, sectionId),
        eq(sections.academicYearId, academicYearId),
        eq(sections.gradeId, gradeId),
        eq(sections.status, "active"),
      ),
    )
    .limit(1)
  if (!section) {
    throw new ApiError(404, "NOT_FOUND", "The section was not found for this class and academic year.")
  }
}

type RouteAssignmentContext = {
  routeId: string
  routeVehicleId: string | null
  pickupScheduleId: string | null
  dropScheduleId: string | null
}

async function loadRouteAssignmentContext(schoolId: string, routeId: string): Promise<RouteAssignmentContext> {
  const db = getDb()
  const [route] = await db
    .select({
      id: transportRoutes.id,
      status: transportRoutes.status,
      vehicleId: transportRoutes.vehicleId,
    })
    .from(transportRoutes)
    .where(and(eq(transportRoutes.schoolId, schoolId), eq(transportRoutes.id, routeId)))
    .limit(1)
  if (!route || route.status !== "active") {
    throw new ApiError(404, "NOT_FOUND", "The route was not found or is not active.")
  }
  const schedules = await db
    .select({ id: transportRouteSchedules.id, scheduleType: transportRouteSchedules.scheduleType })
    .from(transportRouteSchedules)
    .where(
      and(
        eq(transportRouteSchedules.schoolId, schoolId),
        eq(transportRouteSchedules.routeId, routeId),
        eq(transportRouteSchedules.status, "active"),
      ),
    )
  return {
    routeId: route.id,
    routeVehicleId: route.vehicleId,
    pickupScheduleId: schedules.find((s) => s.scheduleType === "morning_pickup")?.id ?? null,
    dropScheduleId: schedules.find((s) => s.scheduleType === "afternoon_drop")?.id ?? null,
  }
}

async function assertStopOnSchedule(schoolId: string, stopId: string | null | undefined, scheduleId: string | null) {
  if (!stopId) {
    return
  }
  if (!scheduleId) {
    throw new ApiError(400, "VALIDATION_ERROR", "This route does not have the schedule required for the selected stop.")
  }
  const db = getDb()
  const [stop] = await db
    .select({ id: transportRouteStops.id })
    .from(transportRouteStops)
    .where(
      and(
        eq(transportRouteStops.schoolId, schoolId),
        eq(transportRouteStops.id, stopId),
        eq(transportRouteStops.scheduleId, scheduleId),
      ),
    )
    .limit(1)
  if (!stop) {
    throw new ApiError(400, "VALIDATION_ERROR", "The stop does not belong to this route.")
  }
}

async function resolveVehicleId(
  schoolId: string,
  routeCtx: RouteAssignmentContext,
  vehicleId: string | null | undefined,
): Promise<string | null> {
  if (routeCtx.routeVehicleId) {
    if (vehicleId && vehicleId !== routeCtx.routeVehicleId) {
      throw new ApiError(400, "VALIDATION_ERROR", "The selected vehicle does not match this route.")
    }
    const [vehicle] = await getDb()
      .select({ id: transportVehicles.id, status: transportVehicles.status })
      .from(transportVehicles)
      .where(and(eq(transportVehicles.schoolId, schoolId), eq(transportVehicles.id, routeCtx.routeVehicleId)))
      .limit(1)
    if (!vehicle || vehicle.status !== "active") {
      return null
    }
    return routeCtx.routeVehicleId
  }
  if (!vehicleId) {
    return null
  }
  const [vehicle] = await getDb()
    .select({ id: transportVehicles.id, status: transportVehicles.status })
    .from(transportVehicles)
    .where(and(eq(transportVehicles.schoolId, schoolId), eq(transportVehicles.id, vehicleId)))
    .limit(1)
  if (!vehicle || vehicle.status !== "active") {
    throw new ApiError(400, "VALIDATION_ERROR", "The vehicle was not found or is not active.")
  }
  return vehicle.id
}

async function resolveEnrollmentsForAssign(
  schoolId: string,
  academicYearId: string,
  gradeId: string,
  sectionId: string | undefined,
  enrollmentIds: string[],
) {
  const db = getDb()
  const clauses = [
    eq(studentEnrollments.schoolId, schoolId),
    eq(studentEnrollments.academicYearId, academicYearId),
    eq(studentEnrollments.gradeId, gradeId),
    eq(studentEnrollments.status, "active"),
    inArray(studentEnrollments.id, enrollmentIds),
  ]
  if (sectionId) {
    clauses.push(eq(studentEnrollments.sectionId, sectionId))
  }
  const rows = await db
    .select({
      enrollment: studentEnrollments,
      student: students,
    })
    .from(studentEnrollments)
    .innerJoin(students, eq(students.id, studentEnrollments.studentId))
    .where(and(...clauses))
  if (rows.length !== enrollmentIds.length) {
    throw new ApiError(400, "VALIDATION_ERROR", "One or more students are not enrolled in the selected scope.")
  }
  return rows
}

export async function listGradeWiseStudents(school: ResolvedSchool, query: StudentTransportListQuery) {
  await assertSectionInScope(school.id, query.academicYearId, query.gradeId, query.sectionId)
  const db = getDb()
  const baseWhere = enrollmentWhere(school.id, query)

  const assignmentJoin = and(
    eq(studentTransportAssignments.studentEnrollmentId, studentEnrollments.id),
    eq(studentTransportAssignments.status, "active"),
  )

  let filterWhere = baseWhere
  if (query.assignmentStatus === "assigned") {
    filterWhere = and(baseWhere, sql`${studentTransportAssignments.id} IS NOT NULL`)
  } else if (query.assignmentStatus === "not_assigned") {
    filterWhere = and(baseWhere, sql`${studentTransportAssignments.id} IS NULL`)
  }
  if (query.routeId) {
    filterWhere = and(filterWhere, eq(studentTransportAssignments.routeId, query.routeId))
  }
  if (query.vehicleId) {
    filterWhere = and(filterWhere, eq(studentTransportAssignments.vehicleId, query.vehicleId))
  }

  const countRow = await db
    .select({ total: count() })
    .from(students)
    .innerJoin(studentEnrollments, eq(studentEnrollments.studentId, students.id))
    .leftJoin(studentTransportAssignments, assignmentJoin)
    .where(filterWhere)
  const total = Number(countRow[0]?.total ?? 0)
  const offset = (query.page - 1) * query.pageSize

  const pickupStops = alias(transportRouteStops, "pickup_stops")
  const dropStops = alias(transportRouteStops, "drop_stops")

  const rows = await db
    .select({
      student: students,
      enrollment: studentEnrollments,
      gradeName: grades.name,
      sectionName: sections.name,
      assignment: studentTransportAssignments,
      routeCode: transportRoutes.routeCode,
      routeName: transportRoutes.routeName,
      vehicleRegistration: transportVehicles.registrationNumber,
      pickupStopName: pickupStops.stopName,
      dropStopName: dropStops.stopName,
    })
    .from(students)
    .innerJoin(studentEnrollments, eq(studentEnrollments.studentId, students.id))
    .innerJoin(grades, eq(grades.id, studentEnrollments.gradeId))
    .innerJoin(sections, eq(sections.id, studentEnrollments.sectionId))
    .leftJoin(studentTransportAssignments, assignmentJoin)
    .leftJoin(transportRoutes, eq(transportRoutes.id, studentTransportAssignments.routeId))
    .leftJoin(transportVehicles, eq(transportVehicles.id, studentTransportAssignments.vehicleId))
    .leftJoin(pickupStops, eq(pickupStops.id, studentTransportAssignments.pickupStopId))
    .leftJoin(dropStops, eq(dropStops.id, studentTransportAssignments.dropStopId))
    .where(filterWhere)
    .orderBy(sortClause(query))
    .limit(query.pageSize)
    .offset(offset)

  const studentIds = rows.map((row) => row.student.id)
  const guardians =
    studentIds.length > 0
      ? await db
          .select({
            studentId: guardianRelationships.studentId,
            name: parentProfiles.fullName,
          })
          .from(guardianRelationships)
          .innerJoin(parentProfiles, eq(parentProfiles.id, guardianRelationships.parentProfileId))
          .where(
            and(
              eq(guardianRelationships.schoolId, school.id),
              inArray(guardianRelationships.studentId, studentIds),
              eq(guardianRelationships.isPrimary, true),
              eq(guardianRelationships.status, "active"),
            ),
          )
      : []
  const guardianByStudent = new Map(guardians.map((row) => [row.studentId, row.name]))

  return {
    students: rows.map((row) => ({
      enrollmentId: row.enrollment.id,
      studentId: row.student.id,
      displayName: row.student.displayName,
      admissionNumber: row.student.admissionNumber,
      rollNumber: row.enrollment.rollNumber,
      gradeName: row.gradeName,
      sectionName: row.sectionName,
      primaryGuardianName: guardianByStudent.get(row.student.id) ?? null,
      assignment: row.assignment
        ? {
            id: row.assignment.id,
            routeId: row.assignment.routeId,
            routeCode: row.routeCode,
            routeName: row.routeName,
            vehicleId: row.assignment.vehicleId,
            vehicleRegistration: row.vehicleRegistration,
            pickupStopName: row.pickupStopName,
            dropStopName: row.dropStopName,
            remarks: row.assignment.remarks,
            assignedAt: row.assignment.assignedAt.toISOString(),
          }
        : null,
    })),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  }
}

export async function gradeWiseSummary(
  school: ResolvedSchool,
  query: Pick<StudentTransportListQuery, "academicYearId" | "gradeId" | "sectionId">,
) {
  await assertSectionInScope(school.id, query.academicYearId, query.gradeId, query.sectionId)
  const db = getDb()
  const baseWhere = enrollmentWhere(school.id, {
    ...query,
    page: 1,
    pageSize: 1,
    assignmentStatus: "all",
    sort: "roll",
    sortDir: "asc",
  } as StudentTransportListQuery)

  const assignmentJoin = and(
    eq(studentTransportAssignments.studentEnrollmentId, studentEnrollments.id),
    eq(studentTransportAssignments.status, "active"),
  )

  const [totals] = await db
    .select({
      total: count(),
      assigned: sql<number>`count(${studentTransportAssignments.id})`,
    })
    .from(students)
    .innerJoin(studentEnrollments, eq(studentEnrollments.studentId, students.id))
    .leftJoin(studentTransportAssignments, assignmentJoin)
    .where(baseWhere)

  const totalStudents = Number(totals?.total ?? 0)
  const assignedStudents = Number(totals?.assigned ?? 0)

  const [routeCount] = await db
    .select({ total: count() })
    .from(transportRoutes)
    .where(and(eq(transportRoutes.schoolId, school.id), eq(transportRoutes.status, "active")))

  return {
    totalStudents,
    assignedStudents,
    unassignedStudents: Math.max(0, totalStudents - assignedStudents),
    availableRoutes: Number(routeCount?.total ?? 0),
  }
}

export async function routeOptionsForAssignment(school: ResolvedSchool, routeId: string) {
  const ctx = await loadRouteAssignmentContext(school.id, routeId)
  const { route } = await getRoute(school, routeId)
  const vehicles =
    ctx.routeVehicleId && route.vehicle?.status === "active"
      ? [
          {
            id: route.vehicle.id,
            registrationNumber: route.vehicle.registrationNumber,
            vehicleName: route.vehicle.vehicleName,
            vehicleType: route.vehicle.vehicleType,
          },
        ]
      : []

  const pickupStops = route.schedules
    .filter((s) => s.scheduleType === "morning_pickup")
    .flatMap((s) =>
      s.stops.map((stop) => ({
        id: stop.id,
        stopName: stop.stopName,
        arrivalTime: stop.arrivalTime,
        arrivalTimeDisplay: stop.arrivalTimeDisplay,
        sequence: stop.sequence,
      })),
    )
  const dropStops = route.schedules
    .filter((s) => s.scheduleType === "afternoon_drop")
    .flatMap((s) =>
      s.stops.map((stop) => ({
        id: stop.id,
        stopName: stop.stopName,
        arrivalTime: stop.arrivalTime,
        arrivalTimeDisplay: stop.arrivalTimeDisplay,
        sequence: stop.sequence,
      })),
    )

  return {
    route: {
      id: route.id,
      routeCode: route.routeCode,
      routeName: route.routeName,
    },
    vehicles,
    pickupStops,
    dropStops,
  }
}

export async function checkAssignmentConflicts(
  school: ResolvedSchool,
  academicYearId: string,
  studentEnrollmentIds: string[],
) {
  await assertAcademicYear(school.id, academicYearId)
  const db = getDb()
  const rows = await db
    .select({
      enrollmentId: studentEnrollments.id,
      studentId: students.id,
      displayName: students.displayName,
      assignmentId: studentTransportAssignments.id,
      routeName: transportRoutes.routeName,
    })
    .from(studentEnrollments)
    .innerJoin(students, eq(students.id, studentEnrollments.studentId))
    .leftJoin(
      studentTransportAssignments,
      and(
        eq(studentTransportAssignments.studentEnrollmentId, studentEnrollments.id),
        eq(studentTransportAssignments.status, "active"),
      ),
    )
    .leftJoin(transportRoutes, eq(transportRoutes.id, studentTransportAssignments.routeId))
    .where(
      and(
        eq(studentEnrollments.schoolId, school.id),
        eq(studentEnrollments.academicYearId, academicYearId),
        inArray(studentEnrollments.id, studentEnrollmentIds),
      ),
    )

  const conflicts = rows
    .filter((row) => row.assignmentId)
    .map((row) => ({
      enrollmentId: row.enrollmentId,
      studentId: row.studentId,
      displayName: row.displayName,
      assignmentId: row.assignmentId!,
      routeName: row.routeName,
    }))

  return { conflicts, conflictCount: conflicts.length }
}

async function deactivateAssignment(
  tx: Pick<ReturnType<typeof getDb>, "update">,
  schoolId: string,
  assignmentId: string,
  adminId: string,
) {
  await tx
    .update(studentTransportAssignments)
    .set({
      status: "removed",
      removedAt: new Date(),
      removedByAdminId: adminId,
      updatedAt: new Date(),
    })
    .where(and(eq(studentTransportAssignments.schoolId, schoolId), eq(studentTransportAssignments.id, assignmentId)))
}

export async function assignTransport(
  school: ResolvedSchool,
  adminId: string,
  body: StudentTransportAssign,
  meta: Meta,
) {
  await assertSectionInScope(school.id, body.academicYearId, body.gradeId, body.sectionId)
  const routeCtx = await loadRouteAssignmentContext(school.id, body.routeId)
  const vehicleId = await resolveVehicleId(school.id, routeCtx, body.vehicleId)
  await assertStopOnSchedule(school.id, body.pickupStopId, routeCtx.pickupScheduleId)
  await assertStopOnSchedule(school.id, body.dropStopId, routeCtx.dropScheduleId)

  const enrollments = await resolveEnrollmentsForAssign(
    school.id,
    body.academicYearId,
    body.gradeId,
    body.sectionId,
    body.studentEnrollmentIds,
  )

  const db = getDb()
  const existing = await db
    .select({
      id: studentTransportAssignments.id,
      studentEnrollmentId: studentTransportAssignments.studentEnrollmentId,
    })
    .from(studentTransportAssignments)
    .where(
      and(
        eq(studentTransportAssignments.schoolId, school.id),
        eq(studentTransportAssignments.academicYearId, body.academicYearId),
        eq(studentTransportAssignments.status, "active"),
        inArray(
          studentTransportAssignments.studentEnrollmentId,
          enrollments.map((row) => row.enrollment.id),
        ),
      ),
    )

  if (existing.length > 0 && body.replaceMode === "skip_assigned") {
    const assignedIds = new Set(existing.map((row) => row.studentEnrollmentId))
    const skipped = existing.length
    const toCreate = enrollments.filter((row) => !assignedIds.has(row.enrollment.id))
    if (toCreate.length === 0) {
      throw new ApiError(409, "ALREADY_ASSIGNED", "All selected students already have transport assignments.")
    }
    return createAssignments(school, adminId, body, toCreate, vehicleId, meta, skipped)
  }

  if (existing.length > 0 && body.replaceMode === "replace_existing" && !body.confirmReplace) {
    throw new ApiError(409, "REPLACE_REQUIRED", "Some students already have assignments. Confirm replacement to continue.")
  }

  const createdIds: string[] = []
  await db.transaction(async (tx) => {
    for (const row of existing) {
      await deactivateAssignment(tx, school.id, row.id, adminId)
    }
    for (const { enrollment, student } of enrollments) {
      const [created] = await tx
        .insert(studentTransportAssignments)
        .values({
          schoolId: school.id,
          studentId: student.id,
          studentEnrollmentId: enrollment.id,
          academicYearId: body.academicYearId,
          routeId: body.routeId,
          vehicleId,
          pickupStopId: body.pickupStopId ?? null,
          dropStopId: body.dropStopId ?? null,
          remarks: body.remarks?.trim() || null,
          assignedByAdminId: adminId,
        })
        .returning({ id: studentTransportAssignments.id })
      if (created) {
        createdIds.push(created.id)
      }
    }
  })

  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "transport.student.assign",
    entityType: "student_transport_assignment",
    entityId: createdIds[0] ?? null,
    afterData: { count: createdIds.length, routeId: body.routeId, replaced: existing.length },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })

  return {
    assignmentIds: createdIds,
    assignedCount: createdIds.length,
    skippedCount: body.replaceMode === "skip_assigned" ? existing.length : 0,
    replacedCount: body.replaceMode === "replace_existing" ? existing.length : 0,
  }
}

async function createAssignments(
  school: ResolvedSchool,
  adminId: string,
  body: StudentTransportAssign,
  enrollments: Awaited<ReturnType<typeof resolveEnrollmentsForAssign>>,
  vehicleId: string | null,
  meta: Meta,
  skippedCount: number,
) {
  const db = getDb()
  const createdIds: string[] = []
  await db.transaction(async (tx) => {
    for (const { enrollment, student } of enrollments) {
      const [created] = await tx
        .insert(studentTransportAssignments)
        .values({
          schoolId: school.id,
          studentId: student.id,
          studentEnrollmentId: enrollment.id,
          academicYearId: body.academicYearId,
          routeId: body.routeId,
          vehicleId,
          pickupStopId: body.pickupStopId ?? null,
          dropStopId: body.dropStopId ?? null,
          remarks: body.remarks?.trim() || null,
          assignedByAdminId: adminId,
        })
        .returning({ id: studentTransportAssignments.id })
      if (created) {
        createdIds.push(created.id)
      }
    }
  })

  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "transport.student.assign",
    entityType: "student_transport_assignment",
    entityId: createdIds[0] ?? null,
    afterData: { count: createdIds.length, routeId: body.routeId, skippedCount },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })

  return {
    assignmentIds: createdIds,
    assignedCount: createdIds.length,
    skippedCount,
    replacedCount: 0,
  }
}

export async function updateAssignment(
  school: ResolvedSchool,
  adminId: string,
  assignmentId: string,
  body: StudentTransportUpdate,
  meta: Meta,
) {
  const db = getDb()
  const [existing] = await db
    .select()
    .from(studentTransportAssignments)
    .where(and(eq(studentTransportAssignments.schoolId, school.id), eq(studentTransportAssignments.id, assignmentId)))
    .limit(1)
  if (!existing || existing.status !== "active") {
    throw new ApiError(404, "NOT_FOUND", "The transport assignment was not found.")
  }

  const routeCtx = await loadRouteAssignmentContext(school.id, body.routeId)
  const vehicleId = await resolveVehicleId(school.id, routeCtx, body.vehicleId)
  await assertStopOnSchedule(school.id, body.pickupStopId, routeCtx.pickupScheduleId)
  await assertStopOnSchedule(school.id, body.dropStopId, routeCtx.dropScheduleId)

  const [row] = await db
    .update(studentTransportAssignments)
    .set({
      routeId: body.routeId,
      vehicleId,
      pickupStopId: body.pickupStopId ?? null,
      dropStopId: body.dropStopId ?? null,
      remarks: body.remarks === undefined ? existing.remarks : body.remarks,
      updatedAt: new Date(),
    })
    .where(eq(studentTransportAssignments.id, assignmentId))
    .returning()
  if (!row) {
    throw new ApiError(500, "INTERNAL_ERROR", "The assignment could not be updated.")
  }

  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "transport.student.update",
    entityType: "student_transport_assignment",
    entityId: assignmentId,
    afterData: { routeId: body.routeId },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })

  return { assignmentId }
}

export async function removeAssignment(
  school: ResolvedSchool,
  adminId: string,
  assignmentId: string,
  meta: Meta,
) {
  const db = getDb()
  const [existing] = await db
    .select({ id: studentTransportAssignments.id })
    .from(studentTransportAssignments)
    .where(
      and(
        eq(studentTransportAssignments.schoolId, school.id),
        eq(studentTransportAssignments.id, assignmentId),
        eq(studentTransportAssignments.status, "active"),
      ),
    )
    .limit(1)
  if (!existing) {
    throw new ApiError(404, "NOT_FOUND", "The transport assignment was not found.")
  }
  await db.transaction(async (tx) => {
    await deactivateAssignment(tx, school.id, assignmentId, adminId)
  })
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "transport.student.remove",
    entityType: "student_transport_assignment",
    entityId: assignmentId,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return { removed: true }
}

export async function bulkRemoveAssignments(
  school: ResolvedSchool,
  adminId: string,
  assignmentIds: string[],
  meta: Meta,
) {
  const db = getDb()
  const rows = await db
    .select({ id: studentTransportAssignments.id })
    .from(studentTransportAssignments)
    .where(
      and(
        eq(studentTransportAssignments.schoolId, school.id),
        eq(studentTransportAssignments.status, "active"),
        inArray(studentTransportAssignments.id, assignmentIds),
      ),
    )
  if (rows.length === 0) {
    throw new ApiError(404, "NOT_FOUND", "No active assignments were found.")
  }
  await db.transaction(async (tx) => {
    for (const row of rows) {
      await deactivateAssignment(tx, school.id, row.id, adminId)
    }
  })
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "transport.student.bulk_remove",
    entityType: "student_transport_assignment",
    entityId: rows[0]?.id ?? null,
    afterData: { count: rows.length },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return { removedCount: rows.length }
}

export type PortalStudentTransportAssignment = {
  academicYear: { id: string; name: string }
  assignment: {
    id: string
    route: Awaited<ReturnType<typeof buildPortalAssignmentRouteDetail>>
    pickupStop: {
      stopName: string
      arrivalTime: string
      arrivalTimeDisplay: string
      landmark: string | null
    } | null
    dropStop: {
      stopName: string
      arrivalTime: string
      arrivalTimeDisplay: string
      landmark: string | null
    } | null
    remarks: string | null
    assignedAt: string
  } | null
}

async function buildPortalAssignmentRouteDetail(school: ResolvedSchool, routeId: string) {
  const { route } = await getRoute(school, routeId)
  if (route.status !== "active") {
    throw new ApiError(404, "NOT_FOUND", "The route was not found.")
  }
  const vehicle =
    route.vehicle?.status === "active"
      ? {
          registrationNumber: route.vehicle.registrationNumber,
          vehicleName: route.vehicle.vehicleName,
          vehicleType: route.vehicle.vehicleType,
          seatingCapacity: route.vehicle.seatingCapacity,
        }
      : null
  return {
    id: route.id,
    routeCode: route.routeCode,
    routeName: route.routeName,
    description: route.description,
    driverName: route.driverName,
    driverMobile: route.driverMobile,
    vehicle,
    schedules: route.schedules.map((schedule) => ({
      scheduleType: schedule.scheduleType,
      stops: schedule.stops.map((stop) => ({
        sequence: stop.sequence,
        stopName: stop.stopName,
        arrivalTime: stop.arrivalTime,
        arrivalTimeDisplay: stop.arrivalTimeDisplay,
        landmark: stop.landmark,
      })),
    })),
    scheduleSummary: route.scheduleSummary,
    stopCount: route.stopCount,
  }
}

async function stopPublic(schoolId: string, stopId: string | null) {
  if (!stopId) {
    return null
  }
  const [stop] = await getDb()
    .select({
      stopName: transportRouteStops.stopName,
      arrivalTime: transportRouteStops.arrivalTime,
      landmark: transportRouteStops.landmark,
    })
    .from(transportRouteStops)
    .where(and(eq(transportRouteStops.schoolId, schoolId), eq(transportRouteStops.id, stopId)))
    .limit(1)
  if (!stop) {
    return null
  }
  return {
    stopName: stop.stopName,
    arrivalTime: stop.arrivalTime,
    arrivalTimeDisplay: formatArrivalTime12(stop.arrivalTime),
    landmark: stop.landmark,
  }
}

export async function getActiveAssignmentForStudent(
  school: ResolvedSchool,
  academicYearId: string,
  studentId: string,
  academicYearName: string,
): Promise<PortalStudentTransportAssignment> {
  const db = getDb()
  const [row] = await db
    .select()
    .from(studentTransportAssignments)
    .where(
      and(
        eq(studentTransportAssignments.schoolId, school.id),
        eq(studentTransportAssignments.studentId, studentId),
        eq(studentTransportAssignments.academicYearId, academicYearId),
        eq(studentTransportAssignments.status, "active"),
      ),
    )
    .limit(1)

  if (!row) {
    return {
      academicYear: { id: academicYearId, name: academicYearName },
      assignment: null,
    }
  }

  const routeDetail = await buildPortalAssignmentRouteDetail(school, row.routeId)
  const pickupStop = await stopPublic(school.id, row.pickupStopId)
  const dropStop = await stopPublic(school.id, row.dropStopId)

  return {
    academicYear: { id: academicYearId, name: academicYearName },
    assignment: {
      id: row.id,
      route: routeDetail,
      pickupStop,
      dropStop,
      remarks: row.remarks,
      assignedAt: row.assignedAt.toISOString(),
    },
  }
}