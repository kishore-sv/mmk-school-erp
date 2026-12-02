import { and, asc, eq, inArray } from "drizzle-orm"

import { getDb } from "../../../db"
import { grades, sections, studentEnrollments, students } from "../../../db/schema"
import { attendanceRecords, attendanceSessions } from "../../../db/schema/attendance"
import { staffProfiles } from "../../../db/schema/people-management"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import {
  lockAttendanceSessionForUpdate,
  loadStudentAttendanceStatusesBeforeSave,
  loadTeacherAttendanceStatusesBeforeSave,
  prepareStudentRegisterNotifications,
  prepareTeacherRegisterNotifications,
  scheduleAttendanceNotificationDelivery,
} from "../academic-notifications/attendance-notifications.service"
import { resolveAttendanceDayContext } from "./attendance-day-context"
import type { AttendanceRecordStatus, SaveStudentRegister, SaveTeacherRegister } from "./attendance.schemas"

type Meta = { ipAddress: string | null; userAgent: string | null; correlationId: string | null }

type SessionRow = typeof attendanceSessions.$inferSelect

function sessionPublic(row: SessionRow) {
  return {
    id: row.id,
    academicYearId: row.academicYearId,
    sessionKind: row.sessionKind,
    sectionId: row.sectionId,
    date: row.attendanceDate,
    status: row.status,
    note: row.note,
    submittedAt: row.submittedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

async function assertSection(schoolId: string, academicYearId: string, sectionId: string) {
  const [section] = await getDb()
    .select({
      id: sections.id,
      gradeId: sections.gradeId,
      name: sections.name,
      gradeName: grades.name,
    })
    .from(sections)
    .innerJoin(grades, eq(sections.gradeId, grades.id))
    .where(
      and(
        eq(sections.schoolId, schoolId),
        eq(sections.id, sectionId),
        eq(sections.academicYearId, academicYearId),
      ),
    )
    .limit(1)
  if (!section) {
    throw new ApiError(404, "NOT_FOUND", "The section was not found for this academic year.")
  }
  return section
}

async function getOrCreateSession(
  school: ResolvedSchool,
  actorId: string | null,
  input: {
    academicYearId: string
    date: string
    sessionKind: "student_section" | "teacher"
    sectionId?: string
  },
) {
  const db = getDb()
  const filters = [
    eq(attendanceSessions.schoolId, school.id),
    eq(attendanceSessions.academicYearId, input.academicYearId),
    eq(attendanceSessions.attendanceDate, input.date),
    eq(attendanceSessions.sessionKind, input.sessionKind),
  ]
  if (input.sessionKind === "student_section" && input.sectionId) {
    filters.push(eq(attendanceSessions.sectionId, input.sectionId))
  }

  const [existing] = await db.select().from(attendanceSessions).where(and(...filters)).limit(1)
  if (existing) {
    return existing
  }

  const [created] = await db
    .insert(attendanceSessions)
    .values({
      schoolId: school.id,
      academicYearId: input.academicYearId,
      sessionKind: input.sessionKind,
      sectionId: input.sessionKind === "student_section" ? input.sectionId : null,
      attendanceDate: input.date,
      createdByAdminId: actorId ?? undefined,
    })
    .returning()
  if (!created) {
    throw new ApiError(500, "INTERNAL_ERROR", "The attendance session could not be created.")
  }
  return created
}

async function assertCanMark(school: ResolvedSchool, academicYearId: string, date: string) {
  const context = await resolveAttendanceDayContext(school, academicYearId, date)
  if (!context.canMarkAttendance) {
    throw new ApiError(400, "VALIDATION_ERROR", context.blockReason ?? "Attendance cannot be marked for this date.")
  }
  return context
}

export async function getDayContext(school: ResolvedSchool, academicYearId: string, date: string) {
  return resolveAttendanceDayContext(school, academicYearId, date)
}

export async function getStudentRegister(
  school: ResolvedSchool,
  actorId: string | null,
  academicYearId: string,
  sectionId: string,
  date: string,
) {
  const section = await assertSection(school.id, academicYearId, sectionId)
  const context = await resolveAttendanceDayContext(school, academicYearId, date)

  const roster = await getDb()
    .select({
      enrollmentId: studentEnrollments.id,
      rollNumber: studentEnrollments.rollNumber,
      studentId: students.id,
      displayName: students.displayName,
      photoObjectKey: students.photoObjectKey,
    })
    .from(studentEnrollments)
    .innerJoin(students, eq(studentEnrollments.studentId, students.id))
    .where(
      and(
        eq(studentEnrollments.schoolId, school.id),
        eq(studentEnrollments.academicYearId, academicYearId),
        eq(studentEnrollments.sectionId, sectionId),
        eq(studentEnrollments.status, "active"),
        eq(students.status, "active"),
      ),
    )
    .orderBy(asc(studentEnrollments.rollNumber), asc(students.displayName))

  let session: SessionRow | null = null
  let recordMap = new Map<string, AttendanceRecordStatus>()

  if (context.canMarkAttendance) {
    session = await getOrCreateSession(school, actorId, {
      academicYearId,
      date,
      sessionKind: "student_section",
      sectionId,
    })
    const records = await getDb()
      .select({
        enrollmentId: attendanceRecords.studentEnrollmentId,
        status: attendanceRecords.status,
      })
      .from(attendanceRecords)
      .where(eq(attendanceRecords.sessionId, session.id))
    recordMap = new Map(
      records
        .filter((row) => row.enrollmentId)
        .map((row) => [row.enrollmentId!, row.status as AttendanceRecordStatus]),
    )
  } else {
    const [existing] = await getDb()
      .select()
      .from(attendanceSessions)
      .where(
        and(
          eq(attendanceSessions.schoolId, school.id),
          eq(attendanceSessions.academicYearId, academicYearId),
          eq(attendanceSessions.attendanceDate, date),
          eq(attendanceSessions.sessionKind, "student_section"),
          eq(attendanceSessions.sectionId, sectionId),
        ),
      )
      .limit(1)
    session = existing ?? null
    if (session) {
      const records = await getDb()
        .select({
          enrollmentId: attendanceRecords.studentEnrollmentId,
          status: attendanceRecords.status,
        })
        .from(attendanceRecords)
        .where(eq(attendanceRecords.sessionId, session.id))
      recordMap = new Map(
        records
          .filter((row) => row.enrollmentId)
          .map((row) => [row.enrollmentId!, row.status as AttendanceRecordStatus]),
      )
    }
  }

  return {
    context,
    section: {
      id: section.id,
      name: section.name,
      gradeId: section.gradeId,
      gradeName: section.gradeName,
      label: `${section.gradeName} – ${section.name}`,
    },
    session: session ? sessionPublic(session) : null,
    students: roster.map((row) => ({
      enrollmentId: row.enrollmentId,
      studentId: row.studentId,
      rollNumber: row.rollNumber,
      displayName: row.displayName,
      status: recordMap.get(row.enrollmentId) ?? "present",
    })),
  }
}

export async function saveStudentRegister(
  school: ResolvedSchool,
  actorId: string | null,
  body: SaveStudentRegister,
  meta: Meta,
) {
  await assertSection(school.id, body.academicYearId, body.sectionId)
  await assertCanMark(school, body.academicYearId, body.date)

  const rosterIds = await getDb()
    .select({ id: studentEnrollments.id })
    .from(studentEnrollments)
    .where(
      and(
        eq(studentEnrollments.schoolId, school.id),
        eq(studentEnrollments.academicYearId, body.academicYearId),
        eq(studentEnrollments.sectionId, body.sectionId),
        eq(studentEnrollments.status, "active"),
      ),
    )
  const rosterSet = new Set(rosterIds.map((row) => row.id))
  for (const record of body.records) {
    if (!rosterSet.has(record.enrollmentId)) {
      throw new ApiError(400, "VALIDATION_ERROR", "A student in the register does not belong to this section.")
    }
  }

  const db = getDb()
  const result = await db.transaction(async (tx) => {
    let session = await getOrCreateSession(school, actorId, {
      academicYearId: body.academicYearId,
      date: body.date,
      sessionKind: "student_section",
      sectionId: body.sectionId,
    })
    if (session.status === "submitted") {
      throw new ApiError(400, "VALIDATION_ERROR", "This register is submitted. Reopen corrections are not enabled yet.")
    }

    if (body.note !== undefined) {
      const [updatedSession] = await tx
        .update(attendanceSessions)
        .set({
          note: body.note?.trim() || null,
          updatedAt: new Date(),
        })
        .where(eq(attendanceSessions.id, session.id))
        .returning()
      session = updatedSession ?? session
    }

    await lockAttendanceSessionForUpdate(tx, session.id)
    const enrollmentIds = body.records.map((record) => record.enrollmentId)
    const previousStatuses = await loadStudentAttendanceStatusesBeforeSave(tx, session.id, enrollmentIds)
    const written: Array<{
      enrollmentId: string
      previousStatus: AttendanceRecordStatus | null
      persistedStatus: AttendanceRecordStatus
      recordId: string
      committedAt: Date
    }> = []
    const now = new Date()
    for (const record of body.records) {
      const previousStatus = previousStatuses.get(record.enrollmentId) ?? null
      const [persisted] = await tx
        .insert(attendanceRecords)
        .values({
          schoolId: school.id,
          sessionId: session.id,
          studentEnrollmentId: record.enrollmentId,
          status: record.status,
          note: record.note?.trim() || null,
          markedByAdminId: actorId ?? undefined,
          markedAt: now,
        })
        .onConflictDoUpdate({
          target: [attendanceRecords.sessionId, attendanceRecords.studentEnrollmentId],
          set: {
            status: record.status,
            note: record.note?.trim() || null,
            markedByAdminId: actorId ?? undefined,
            markedAt: now,
            updatedAt: now,
          },
        })
        .returning({
          id: attendanceRecords.id,
          status: attendanceRecords.status,
          updatedAt: attendanceRecords.updatedAt,
        })
      if (!persisted) {
        throw new ApiError(500, "INTERNAL_ERROR", "The attendance record could not be saved.")
      }
      written.push({
        enrollmentId: record.enrollmentId,
        previousStatus,
        persistedStatus: persisted.status as AttendanceRecordStatus,
        recordId: persisted.id,
        committedAt: persisted.updatedAt,
      })
    }

    await insertSchoolAudit(tx, {
      schoolId: school.id,
      actorAdminId: actorId,
      action: "attendance.student_register_saved",
      entityType: "attendance_session",
      entityId: session.id,
      afterData: { date: body.date, sectionId: body.sectionId, count: body.records.length },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })

    const pendingDelivery = await prepareStudentRegisterNotifications(school, tx, {
      sessionId: session.id,
      attendanceDate: body.date,
      written,
      previousStatuses,
    })

    const register = await getStudentRegister(school, actorId, body.academicYearId, body.sectionId, body.date)
    return { register, pendingDelivery }
  })

  scheduleAttendanceNotificationDelivery(result.pendingDelivery)
  return result.register
}

export async function submitStudentRegister(
  school: ResolvedSchool,
  actorId: string | null,
  academicYearId: string,
  sectionId: string,
  date: string,
  meta: Meta,
) {
  await assertCanMark(school, academicYearId, date)
  const [session] = await getDb()
    .select()
    .from(attendanceSessions)
    .where(
      and(
        eq(attendanceSessions.schoolId, school.id),
        eq(attendanceSessions.academicYearId, academicYearId),
        eq(attendanceSessions.attendanceDate, date),
        eq(attendanceSessions.sessionKind, "student_section"),
        eq(attendanceSessions.sectionId, sectionId),
      ),
    )
    .limit(1)
  if (!session) {
    throw new ApiError(400, "VALIDATION_ERROR", "Save the register before submitting.")
  }
  if (session.status === "submitted") {
    return getStudentRegister(school, actorId, academicYearId, sectionId, date)
  }
  const now = new Date()
  await getDb()
    .update(attendanceSessions)
    .set({
      status: "submitted",
      submittedByAdminId: actorId ?? undefined,
      submittedAt: now,
      updatedAt: now,
    })
    .where(eq(attendanceSessions.id, session.id))
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "attendance.student_register_submitted",
    entityType: "attendance_session",
    entityId: session.id,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return getStudentRegister(school, actorId, academicYearId, sectionId, date)
}

export async function getTeacherRegister(school: ResolvedSchool, actorId: string, academicYearId: string, date: string) {
  const context = await resolveAttendanceDayContext(school, academicYearId, date)

  const roster = await getDb()
    .select({
      staffProfileId: staffProfiles.id,
      employeeId: staffProfiles.employeeId,
      displayName: staffProfiles.displayName,
      designation: staffProfiles.designation,
      employmentStatus: staffProfiles.employmentStatus,
    })
    .from(staffProfiles)
    .where(
      and(
        eq(staffProfiles.schoolId, school.id),
        eq(staffProfiles.status, "active"),
        inArray(staffProfiles.employmentStatus, ["active", "on_leave"]),
      ),
    )
    .orderBy(asc(staffProfiles.displayName))

  let session: SessionRow | null = null
  let recordMap = new Map<string, AttendanceRecordStatus>()

  if (context.canMarkAttendance) {
    session = await getOrCreateSession(school, actorId, {
      academicYearId,
      date,
      sessionKind: "teacher",
    })
    const records = await getDb()
      .select({
        staffProfileId: attendanceRecords.staffProfileId,
        status: attendanceRecords.status,
      })
      .from(attendanceRecords)
      .where(eq(attendanceRecords.sessionId, session.id))
    recordMap = new Map(
      records
        .filter((row) => row.staffProfileId)
        .map((row) => [row.staffProfileId!, row.status as AttendanceRecordStatus]),
    )
  } else {
    const [existing] = await getDb()
      .select()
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
    session = existing ?? null
    if (session) {
      const records = await getDb()
        .select({
          staffProfileId: attendanceRecords.staffProfileId,
          status: attendanceRecords.status,
        })
        .from(attendanceRecords)
        .where(eq(attendanceRecords.sessionId, session.id))
      recordMap = new Map(
        records
          .filter((row) => row.staffProfileId)
          .map((row) => [row.staffProfileId!, row.status as AttendanceRecordStatus]),
      )
    }
  }

  const defaultForStaff = (staffId: string, employmentStatus: string): AttendanceRecordStatus => {
    if (recordMap.has(staffId)) {
      return recordMap.get(staffId)!
    }
    return employmentStatus === "on_leave" ? "leave" : "present"
  }

  return {
    context,
    session: session ? sessionPublic(session) : null,
    teachers: roster.map((row) => ({
      staffProfileId: row.staffProfileId,
      employeeId: row.employeeId,
      displayName: row.displayName,
      designation: row.designation,
      employmentStatus: row.employmentStatus,
      status: defaultForStaff(row.staffProfileId, row.employmentStatus),
    })),
  }
}

export async function saveTeacherRegister(
  school: ResolvedSchool,
  actorId: string,
  body: SaveTeacherRegister,
  meta: Meta,
) {
  await assertCanMark(school, body.academicYearId, body.date)

  const rosterIds = await getDb()
    .select({ id: staffProfiles.id })
    .from(staffProfiles)
    .where(and(eq(staffProfiles.schoolId, school.id), eq(staffProfiles.status, "active")))
  const rosterSet = new Set(rosterIds.map((row) => row.id))
  for (const record of body.records) {
    if (!rosterSet.has(record.staffProfileId)) {
      throw new ApiError(400, "VALIDATION_ERROR", "A teacher in the register was not found.")
    }
  }

  const db = getDb()
  const result = await db.transaction(async (tx) => {
    let session = await getOrCreateSession(school, actorId, {
      academicYearId: body.academicYearId,
      date: body.date,
      sessionKind: "teacher",
    })
    if (session.status === "submitted") {
      throw new ApiError(400, "VALIDATION_ERROR", "This register is submitted. Reopen corrections are not enabled yet.")
    }

    if (body.note !== undefined) {
      const [updatedSession] = await tx
        .update(attendanceSessions)
        .set({
          note: body.note?.trim() || null,
          updatedAt: new Date(),
        })
        .where(eq(attendanceSessions.id, session.id))
        .returning()
      session = updatedSession ?? session
    }

    await lockAttendanceSessionForUpdate(tx, session.id)
    const staffIds = body.records.map((record) => record.staffProfileId)
    const previousStatuses = await loadTeacherAttendanceStatusesBeforeSave(tx, session.id, staffIds)
    const written: Array<{
      staffProfileId: string
      previousStatus: AttendanceRecordStatus | null
      persistedStatus: AttendanceRecordStatus
      recordId: string
      committedAt: Date
    }> = []
    const now = new Date()
    for (const record of body.records) {
      const previousStatus = previousStatuses.get(record.staffProfileId) ?? null
      const [persisted] = await tx
        .insert(attendanceRecords)
        .values({
          schoolId: school.id,
          sessionId: session.id,
          staffProfileId: record.staffProfileId,
          status: record.status,
          note: record.note?.trim() || null,
          markedByAdminId: actorId,
          markedAt: now,
        })
        .onConflictDoUpdate({
          target: [attendanceRecords.sessionId, attendanceRecords.staffProfileId],
          set: {
            status: record.status,
            note: record.note?.trim() || null,
            markedByAdminId: actorId,
            markedAt: now,
            updatedAt: now,
          },
        })
        .returning({
          id: attendanceRecords.id,
          status: attendanceRecords.status,
          updatedAt: attendanceRecords.updatedAt,
        })
      if (!persisted) {
        throw new ApiError(500, "INTERNAL_ERROR", "The attendance record could not be saved.")
      }
      written.push({
        staffProfileId: record.staffProfileId,
        previousStatus,
        persistedStatus: persisted.status as AttendanceRecordStatus,
        recordId: persisted.id,
        committedAt: persisted.updatedAt,
      })
    }

    await insertSchoolAudit(tx, {
      schoolId: school.id,
      actorAdminId: actorId,
      action: "attendance.teacher_register_saved",
      entityType: "attendance_session",
      entityId: session.id,
      afterData: { date: body.date, count: body.records.length },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })

    const pendingDelivery = await prepareTeacherRegisterNotifications(school, tx, {
      sessionId: session.id,
      attendanceDate: body.date,
      written,
      previousStatuses,
    })

    const register = await getTeacherRegister(school, actorId, body.academicYearId, body.date)
    return { register, pendingDelivery }
  })

  scheduleAttendanceNotificationDelivery(result.pendingDelivery)
  return result.register
}

export async function submitTeacherRegister(
  school: ResolvedSchool,
  actorId: string,
  academicYearId: string,
  date: string,
  meta: Meta,
) {
  await assertCanMark(school, academicYearId, date)
  const [session] = await getDb()
    .select()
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
  if (!session) {
    throw new ApiError(400, "VALIDATION_ERROR", "Save the register before submitting.")
  }
  if (session.status === "submitted") {
    return getTeacherRegister(school, actorId, academicYearId, date)
  }
  const now = new Date()
  await getDb()
    .update(attendanceSessions)
    .set({
      status: "submitted",
      submittedByAdminId: actorId,
      submittedAt: now,
      updatedAt: now,
    })
    .where(eq(attendanceSessions.id, session.id))
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "attendance.teacher_register_submitted",
    entityType: "attendance_session",
    entityId: session.id,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return getTeacherRegister(school, actorId, academicYearId, date)
}