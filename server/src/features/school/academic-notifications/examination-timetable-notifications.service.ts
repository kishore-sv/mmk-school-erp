import { and, eq } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  examStructureEntries,
  examinations,
  grades,
  sections,
  studentEnrollments,
  students,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { scheduleDeliverNotificationsAfterCreate } from "../../realtime/notifications/deliver-after-create.service"
import { createNotificationsTransactional } from "../../realtime/notifications/notification-create.service"
import type { CreatedRecipientRecord } from "../../realtime/notifications/notification-create.service"
import {
  resolveGuardianPortalAccounts,
  resolveStudentPortalAccounts,
} from "./recipient-resolution.service"

async function classEnrollmentStudentIds(
  schoolId: string,
  academicYearId: string,
  gradeId: string,
  sectionId: string,
) {
  const rows = await getDb()
    .select({ studentId: students.id })
    .from(studentEnrollments)
    .innerJoin(students, eq(students.id, studentEnrollments.studentId))
    .where(
      and(
        eq(studentEnrollments.schoolId, schoolId),
        eq(studentEnrollments.academicYearId, academicYearId),
        eq(studentEnrollments.gradeId, gradeId),
        eq(studentEnrollments.sectionId, sectionId),
        eq(studentEnrollments.status, "active"),
        eq(students.status, "active"),
      ),
    )
  return rows.map((row) => row.studentId)
}

async function examinationMeta(schoolId: string, examinationId: string) {
  const [row] = await getDb()
    .select({
      examinationName: examStructureEntries.name,
      gradeName: grades.name,
      sectionName: sections.name,
      academicYearId: examinations.academicYearId,
      gradeId: examinations.gradeId,
      sectionId: examinations.sectionId,
    })
    .from(examinations)
    .innerJoin(examStructureEntries, eq(examStructureEntries.id, examinations.structureEntryId))
    .innerJoin(grades, eq(grades.id, examinations.gradeId))
    .innerJoin(sections, eq(sections.id, examinations.sectionId))
    .where(and(eq(examinations.schoolId, schoolId), eq(examinations.id, examinationId)))
    .limit(1)
  return row ?? null
}

export async function notifyExaminationTimetablePublished(
  school: ResolvedSchool,
  examinationId: string,
  versionNumber: number,
) {
  const meta = await examinationMeta(school.id, examinationId)
  if (!meta) {
    return
  }
  const studentIds = await classEnrollmentStudentIds(
    school.id,
    meta.academicYearId,
    meta.gradeId,
    meta.sectionId,
  )
  const db = getDb()
  const classLabel = `${meta.gradeName} ${meta.sectionName}`.trim()
  const pending: CreatedRecipientRecord[] = []

  const studentRecipients = await resolveStudentPortalAccounts(db, school.id, studentIds)
  if (studentRecipients.length > 0) {
    const created = await createNotificationsTransactional({
      type: "EXAMINATION_TIMETABLE_PUBLISHED_STUDENT",
      variables: {
        examinationName: meta.examinationName,
        classLabel,
        examinationId,
        versionNumber: String(versionNumber),
      },
      recipients: studentRecipients,
      schoolId: school.id,
      tenantId: school.tenantId,
      actionParams: { examinationId },
      sourceModule: "examination",
      sourceEntityId: examinationId,
      idempotencyKey: `examination-timetable-published-student:${examinationId}:${versionNumber}`,
    })
    if (!created.idempotent) {
      pending.push(...created.recipients)
    }
  }

  const guardianRecipients = await resolveGuardianPortalAccounts(db, school.id, studentIds)
  if (guardianRecipients.length > 0) {
    const created = await createNotificationsTransactional({
      type: "EXAMINATION_TIMETABLE_PUBLISHED_GUARDIAN",
      variables: {
        examinationName: meta.examinationName,
        classLabel,
        examinationId,
        versionNumber: String(versionNumber),
      },
      recipients: guardianRecipients,
      schoolId: school.id,
      tenantId: school.tenantId,
      actionParams: { examinationId },
      sourceModule: "examination",
      sourceEntityId: examinationId,
      idempotencyKey: `examination-timetable-published-guardian:${examinationId}:${versionNumber}`,
    })
    if (!created.idempotent) {
      pending.push(...created.recipients)
    }
  }

  if (pending.length > 0) {
    scheduleDeliverNotificationsAfterCreate(pending)
  }
}

export async function notifyExaminationHallTicketsPublished(
  school: ResolvedSchool,
  examinationId: string,
  batchId: string,
) {
  const meta = await examinationMeta(school.id, examinationId)
  if (!meta) {
    return
  }
  const studentIds = await classEnrollmentStudentIds(
    school.id,
    meta.academicYearId,
    meta.gradeId,
    meta.sectionId,
  )
  const db = getDb()
  const classLabel = `${meta.gradeName} ${meta.sectionName}`.trim()
  const pending: CreatedRecipientRecord[] = []

  const studentRecipients = await resolveStudentPortalAccounts(db, school.id, studentIds)
  if (studentRecipients.length > 0) {
    const created = await createNotificationsTransactional({
      type: "EXAMINATION_HALL_TICKETS_PUBLISHED_STUDENT",
      variables: {
        examinationName: meta.examinationName,
        classLabel,
        examinationId,
      },
      recipients: studentRecipients,
      schoolId: school.id,
      tenantId: school.tenantId,
      actionParams: { examinationId },
      sourceModule: "examination",
      sourceEntityId: examinationId,
      idempotencyKey: `examination-hall-tickets-published-student:${examinationId}:${batchId}`,
    })
    if (!created.idempotent) {
      pending.push(...created.recipients)
    }
  }

  const guardianRecipients = await resolveGuardianPortalAccounts(db, school.id, studentIds)
  if (guardianRecipients.length > 0) {
    const created = await createNotificationsTransactional({
      type: "EXAMINATION_HALL_TICKETS_PUBLISHED_GUARDIAN",
      variables: {
        examinationName: meta.examinationName,
        classLabel,
        examinationId,
      },
      recipients: guardianRecipients,
      schoolId: school.id,
      tenantId: school.tenantId,
      actionParams: { examinationId },
      sourceModule: "examination",
      sourceEntityId: examinationId,
      idempotencyKey: `examination-hall-tickets-published-guardian:${examinationId}:${batchId}`,
    })
    if (!created.idempotent) {
      pending.push(...created.recipients)
    }
  }

  if (pending.length > 0) {
    scheduleDeliverNotificationsAfterCreate(pending)
  }
}