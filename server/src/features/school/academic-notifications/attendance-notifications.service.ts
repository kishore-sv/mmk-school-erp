import { and, eq, inArray } from "drizzle-orm"

import type { Database } from "../../../db"
import { attendanceRecords, attendanceSessions } from "../../../db/schema/attendance"
import { studentEnrollments, students } from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import {
  createNotificationsTransactional,
  type CreatedRecipientRecord,
  type TrustedRecipientInput,
} from "../../realtime/notifications/notification-create.service"
import { formatSchoolDateDisplay } from "../../realtime/notifications/format-school-datetime"
import { scheduleDeliverNotificationsAfterCreate } from "../../realtime/notifications/deliver-after-create.service"
import type { AttendanceRecordStatus } from "../attendance/attendance.schemas"
import {
  dedupeTrustedRecipients,
  resolveGuardianPortalAccounts,
  resolveStudentPortalAccounts,
  resolveTeacherAttendanceRecipient,
} from "./recipient-resolution.service"

export type AttendanceAbsentTransition = {
  enrollmentId?: string
  staffProfileId?: string
  previousStatus: AttendanceRecordStatus | null
  nextStatus: AttendanceRecordStatus
  recordId: string
  committedAt: Date
}

export function attendanceAbsentTransitionIdempotencyKey(input: {
  sessionId: string
  scope: "student" | "student-parent" | "teacher"
  entityId: string
  previousStatus: AttendanceRecordStatus | null
  committedAt: Date
}): string {
  const from = input.previousStatus ?? "unmarked"
  const stamp = input.committedAt.toISOString()
  return `attendance-absent:${input.scope}:${input.sessionId}:${input.entityId}:${from}->absent:${stamp}`
}

/** Serializes register saves for the same session (concurrent transition safety). */
export async function lockAttendanceSessionForUpdate(tx: Database, sessionId: string): Promise<void> {
  await tx
    .select({ id: attendanceSessions.id })
    .from(attendanceSessions)
    .where(eq(attendanceSessions.id, sessionId))
    .for("update")
}

async function loadPreviousStudentStatuses(
  db: Database,
  sessionId: string,
  enrollmentIds: string[],
  options?: { forUpdate?: boolean },
): Promise<Map<string, AttendanceRecordStatus>> {
  if (enrollmentIds.length === 0) {
    return new Map()
  }
  const base = db
    .select({
      enrollmentId: attendanceRecords.studentEnrollmentId,
      status: attendanceRecords.status,
    })
    .from(attendanceRecords)
    .where(
      and(
        eq(attendanceRecords.sessionId, sessionId),
        inArray(attendanceRecords.studentEnrollmentId, enrollmentIds),
      ),
    )
  const rows = await (options?.forUpdate ? base.for("update") : base)
  const map = new Map<string, AttendanceRecordStatus>()
  for (const row of rows) {
    if (row.enrollmentId) {
      map.set(row.enrollmentId, row.status as AttendanceRecordStatus)
    }
  }
  return map
}

async function loadPreviousTeacherStatuses(
  db: Database,
  sessionId: string,
  staffProfileIds: string[],
  options?: { forUpdate?: boolean },
): Promise<Map<string, AttendanceRecordStatus>> {
  if (staffProfileIds.length === 0) {
    return new Map()
  }
  const base = db
    .select({
      staffProfileId: attendanceRecords.staffProfileId,
      status: attendanceRecords.status,
    })
    .from(attendanceRecords)
    .where(
      and(
        eq(attendanceRecords.sessionId, sessionId),
        inArray(attendanceRecords.staffProfileId, staffProfileIds),
      ),
    )
  const rows = await (options?.forUpdate ? base.for("update") : base)
  const map = new Map<string, AttendanceRecordStatus>()
  for (const row of rows) {
    if (row.staffProfileId) {
      map.set(row.staffProfileId, row.status as AttendanceRecordStatus)
    }
  }
  return map
}

/** Uses authoritative persisted status after write vs. pre-update DB state — not request intent alone. */
export function absentTransitionsFromPersistedWrite<T extends "student" | "teacher">(input: {
  kind: T
  previous: Map<string, AttendanceRecordStatus>
  written: Array<{
    key: string
    previousStatus: AttendanceRecordStatus | null
    persistedStatus: AttendanceRecordStatus
    recordId: string
    committedAt: Date
  }>
}): AttendanceAbsentTransition[] {
  const out: AttendanceAbsentTransition[] = []
  for (const row of input.written) {
    const previousStatus = row.previousStatus ?? input.previous.get(row.key) ?? null
    if (row.persistedStatus !== "absent" || previousStatus === "absent") {
      continue
    }
    out.push({
      enrollmentId: input.kind === "student" ? row.key : undefined,
      staffProfileId: input.kind === "teacher" ? row.key : undefined,
      previousStatus,
      nextStatus: row.persistedStatus,
      recordId: row.recordId,
      committedAt: row.committedAt,
    })
  }
  return out
}

export function studentAbsentTransitions(input: {
  previous: Map<string, AttendanceRecordStatus>
  records: Array<{ enrollmentId: string; status: AttendanceRecordStatus }>
}): AttendanceAbsentTransition[] {
  return absentTransitionsFromPersistedWrite({
    kind: "student",
    previous: input.previous,
    written: input.records.map((record) => ({
      key: record.enrollmentId,
      previousStatus: input.previous.get(record.enrollmentId) ?? null,
      persistedStatus: record.status,
      recordId: "synthetic",
      committedAt: new Date(0),
    })),
  })
}

export function teacherAbsentTransitions(input: {
  previous: Map<string, AttendanceRecordStatus>
  records: Array<{ staffProfileId: string; status: AttendanceRecordStatus }>
}): AttendanceAbsentTransition[] {
  return absentTransitionsFromPersistedWrite({
    kind: "teacher",
    previous: input.previous,
    written: input.records.map((record) => ({
      key: record.staffProfileId,
      previousStatus: input.previous.get(record.staffProfileId) ?? null,
      persistedStatus: record.status,
      recordId: "synthetic",
      committedAt: new Date(0),
    })),
  })
}

async function loadStudentNamesByEnrollment(
  db: Database,
  schoolId: string,
  enrollmentIds: string[],
): Promise<Map<string, { studentId: string; displayName: string }>> {
  if (enrollmentIds.length === 0) {
    return new Map()
  }
  const rows = await db
    .select({
      enrollmentId: studentEnrollments.id,
      studentId: students.id,
      displayName: students.displayName,
    })
    .from(studentEnrollments)
    .innerJoin(students, eq(students.id, studentEnrollments.studentId))
    .where(
      and(
        eq(studentEnrollments.schoolId, schoolId),
        inArray(studentEnrollments.id, enrollmentIds),
        eq(students.status, "active"),
      ),
    )
  return new Map(rows.map((row) => [row.enrollmentId, { studentId: row.studentId, displayName: row.displayName }]))
}

export async function notifyStudentAbsentTransitions(
  school: ResolvedSchool,
  tx: Database,
  input: {
    sessionId: string
    attendanceDate: string
    transitions: AttendanceAbsentTransition[]
  },
): Promise<CreatedRecipientRecord[]> {
  const pending: CreatedRecipientRecord[] = []
  if (input.transitions.length === 0) {
    return pending
  }

  const enrollmentIds = input.transitions.map((t) => t.enrollmentId!).filter(Boolean)
  const names = await loadStudentNamesByEnrollment(tx, school.id, enrollmentIds)
  const dateLabel = formatSchoolDateDisplay(input.attendanceDate)

  for (const transition of input.transitions) {
    const info = names.get(transition.enrollmentId!)
    if (!info) {
      continue
    }
    const studentRecipients = await resolveStudentPortalAccounts(tx, school.id, [info.studentId])
    const parentRecipients = await resolveGuardianPortalAccounts(tx, school.id, [info.studentId])

    if (studentRecipients.length > 0) {
      const created = await createNotificationsTransactional(
        {
          type: "STUDENT_MARKED_ABSENT",
          variables: {
            description: `You were marked absent on ${dateLabel}.`,
            attendanceDate: dateLabel,
            studentId: info.studentId,
          },
          recipients: studentRecipients,
          schoolId: school.id,
          tenantId: school.tenantId,
          actionParams: { studentId: info.studentId },
          sourceModule: "attendance",
          sourceEntityId: transition.recordId,
          idempotencyKey: attendanceAbsentTransitionIdempotencyKey({
            sessionId: input.sessionId,
            scope: "student",
            entityId: transition.enrollmentId!,
            previousStatus: transition.previousStatus,
            committedAt: transition.committedAt,
          }),
        },
        tx,
      )
      if (!created.idempotent) {
        pending.push(...created.recipients)
      }
    }

    if (parentRecipients.length > 0) {
      const created = await createNotificationsTransactional(
        {
          type: "STUDENT_MARKED_ABSENT",
          variables: {
            description: `Your child ${info.displayName} was marked absent on ${dateLabel}.`,
            attendanceDate: dateLabel,
            studentId: info.studentId,
          },
          recipients: parentRecipients,
          schoolId: school.id,
          tenantId: school.tenantId,
          actionParams: { studentId: info.studentId },
          sourceModule: "attendance",
          sourceEntityId: transition.recordId,
          idempotencyKey: attendanceAbsentTransitionIdempotencyKey({
            sessionId: input.sessionId,
            scope: "student-parent",
            entityId: transition.enrollmentId!,
            previousStatus: transition.previousStatus,
            committedAt: transition.committedAt,
          }),
        },
        tx,
      )
      if (!created.idempotent) {
        pending.push(...created.recipients)
      }
    }
  }

  return pending
}

export async function notifyTeacherAbsentTransitions(
  school: ResolvedSchool,
  tx: Database,
  input: {
    sessionId: string
    attendanceDate: string
    transitions: AttendanceAbsentTransition[]
  },
): Promise<CreatedRecipientRecord[]> {
  const pending: CreatedRecipientRecord[] = []
  const dateLabel = formatSchoolDateDisplay(input.attendanceDate)

  for (const transition of input.transitions) {
    const staffProfileId = transition.staffProfileId!
    const recipient = await resolveTeacherAttendanceRecipient(tx, school.id, staffProfileId)
    if (!recipient) {
      continue
    }
    const created = await createNotificationsTransactional(
      {
        type: "TEACHER_MARKED_ABSENT",
        variables: { attendanceDate: dateLabel },
        recipients: [recipient],
        schoolId: school.id,
        tenantId: school.tenantId,
        actionParams: {},
        sourceModule: "attendance",
        sourceEntityId: transition.recordId,
        idempotencyKey: attendanceAbsentTransitionIdempotencyKey({
          sessionId: input.sessionId,
          scope: "teacher",
          entityId: staffProfileId,
          previousStatus: transition.previousStatus,
          committedAt: transition.committedAt,
        }),
      },
      tx,
    )
    if (!created.idempotent) {
      pending.push(...created.recipients)
    }
  }

  return pending
}

export function scheduleAttendanceNotificationDelivery(records: CreatedRecipientRecord[]): void {
  scheduleDeliverNotificationsAfterCreate(records)
}

export async function loadStudentAttendanceStatusesBeforeSave(
  tx: Database,
  sessionId: string,
  enrollmentIds: string[],
): Promise<Map<string, AttendanceRecordStatus>> {
  return loadPreviousStudentStatuses(tx, sessionId, enrollmentIds, { forUpdate: true })
}

export async function loadTeacherAttendanceStatusesBeforeSave(
  tx: Database,
  sessionId: string,
  staffProfileIds: string[],
): Promise<Map<string, AttendanceRecordStatus>> {
  return loadPreviousTeacherStatuses(tx, sessionId, staffProfileIds, { forUpdate: true })
}

export async function prepareStudentRegisterNotifications(
  school: ResolvedSchool,
  tx: Database,
  input: {
    sessionId: string
    attendanceDate: string
    written: Array<{
      enrollmentId: string
      previousStatus: AttendanceRecordStatus | null
      persistedStatus: AttendanceRecordStatus
      recordId: string
      committedAt: Date
    }>
    previousStatuses: Map<string, AttendanceRecordStatus>
  },
): Promise<CreatedRecipientRecord[]> {
  const transitions = absentTransitionsFromPersistedWrite({
    kind: "student",
    previous: input.previousStatuses,
    written: input.written.map((row) => ({
      key: row.enrollmentId,
      previousStatus: row.previousStatus,
      persistedStatus: row.persistedStatus,
      recordId: row.recordId,
      committedAt: row.committedAt,
    })),
  })
  return notifyStudentAbsentTransitions(school, tx, {
    sessionId: input.sessionId,
    attendanceDate: input.attendanceDate,
    transitions,
  })
}

export async function prepareTeacherRegisterNotifications(
  school: ResolvedSchool,
  tx: Database,
  input: {
    sessionId: string
    attendanceDate: string
    written: Array<{
      staffProfileId: string
      previousStatus: AttendanceRecordStatus | null
      persistedStatus: AttendanceRecordStatus
      recordId: string
      committedAt: Date
    }>
    previousStatuses: Map<string, AttendanceRecordStatus>
  },
): Promise<CreatedRecipientRecord[]> {
  const transitions = absentTransitionsFromPersistedWrite({
    kind: "teacher",
    previous: input.previousStatuses,
    written: input.written.map((row) => ({
      key: row.staffProfileId,
      previousStatus: row.previousStatus,
      persistedStatus: row.persistedStatus,
      recordId: row.recordId,
      committedAt: row.committedAt,
    })),
  })
  return notifyTeacherAbsentTransitions(school, tx, {
    sessionId: input.sessionId,
    attendanceDate: input.attendanceDate,
    transitions,
  })
}

/** For tests and bulk validation — does not persist. */
export function buildStudentAbsentRecipientsForTest(
  studentAccountId: string,
  parentAccountIds: string[],
): TrustedRecipientInput[] {
  return dedupeTrustedRecipients([
    { kind: "portal_student", recipientId: studentAccountId },
    ...parentAccountIds.map((id) => ({ kind: "portal_parent" as const, recipientId: id })),
  ])
}