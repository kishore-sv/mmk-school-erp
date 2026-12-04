import { and, desc, eq } from "drizzle-orm"

import type { Database } from "../../../db"
import { getDb } from "../../../db"
import {
  examinationMarksAssignments,
  examinationMarksSubmissions,
  examinationPublications,
  examinations,
  examStructureEntries,
  grades,
  schoolAdminAccounts,
  schoolAdminRoleActions,
  sections,
  staffProfiles,
  subjects,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { scheduleDeliverNotificationsAfterCreate } from "../../realtime/notifications/deliver-after-create.service"
import {
  createNotificationsTransactional,
  type CreatedRecipientRecord,
} from "../../realtime/notifications/notification-create.service"
import {
  dedupeTrustedRecipients,
  resolveGuardianPortalAccounts,
  resolveStudentPortalAccounts,
  resolveTeacherPortalAccounts,
} from "./recipient-resolution.service"

function formatClassLabel(gradeName: string, sectionName: string): string {
  return `${gradeName} ${sectionName}`.trim()
}

export async function resolveSchoolAdminAccountsWithAction(
  db: Database,
  schoolId: string,
  actionKey: string,
): Promise<{ kind: "school_admin"; recipientId: string }[]> {
  const superAdmins = await db
    .select({ id: schoolAdminAccounts.id })
    .from(schoolAdminAccounts)
    .where(
      and(
        eq(schoolAdminAccounts.schoolId, schoolId),
        eq(schoolAdminAccounts.status, "active"),
        eq(schoolAdminAccounts.isSuperAdmin, true),
      ),
    )

  const withAction = await db
    .select({ id: schoolAdminAccounts.id })
    .from(schoolAdminAccounts)
    .innerJoin(schoolAdminRoleActions, eq(schoolAdminRoleActions.roleId, schoolAdminAccounts.roleId))
    .where(
      and(
        eq(schoolAdminAccounts.schoolId, schoolId),
        eq(schoolAdminAccounts.status, "active"),
        eq(schoolAdminRoleActions.actionKey, actionKey),
      ),
    )

  return dedupeTrustedRecipients([
    ...superAdmins.map((row) => ({ kind: "school_admin" as const, recipientId: row.id })),
    ...withAction.map((row) => ({ kind: "school_admin" as const, recipientId: row.id })),
  ])
}

async function loadExaminationNotificationMeta(schoolId: string, examinationId: string) {
  const db = getDb()
  const [row] = await db
    .select({
      examinationName: examStructureEntries.name,
      gradeName: grades.name,
      sectionName: sections.name,
    })
    .from(examinations)
    .innerJoin(examStructureEntries, eq(examStructureEntries.id, examinations.structureEntryId))
    .innerJoin(grades, eq(grades.id, examinations.gradeId))
    .innerJoin(sections, eq(sections.id, examinations.sectionId))
    .where(and(eq(examinations.schoolId, schoolId), eq(examinations.id, examinationId)))
    .limit(1)
  if (!row) {
    return null
  }
  return {
    examinationName: row.examinationName,
    classLabel: formatClassLabel(row.gradeName, row.sectionName),
  }
}

export function examinationMarksEntryOpenedIdempotencyKey(
  examinationId: string,
  staffProfileId: string,
  openedAt: Date,
): string {
  return `examination-marks-entry-open:${examinationId}:${staffProfileId}:${openedAt.toISOString()}`
}

export async function notifyExaminationMarksEntryOpened(
  school: ResolvedSchool,
  examinationId: string,
  openedAt: Date,
): Promise<void> {
  const db = getDb()
  const meta = await loadExaminationNotificationMeta(school.id, examinationId)
  if (!meta) {
    return
  }

  const assignmentRows = await db
    .select({
      staffProfileId: examinationMarksAssignments.evaluatorStaffId,
    })
    .from(examinationMarksAssignments)
    .where(
      and(
        eq(examinationMarksAssignments.schoolId, school.id),
        eq(examinationMarksAssignments.examinationId, examinationId),
      ),
    )

  if (assignmentRows.length === 0) {
    return
  }

  const countByStaff = new Map<string, number>()
  for (const row of assignmentRows) {
    countByStaff.set(row.staffProfileId, (countByStaff.get(row.staffProfileId) ?? 0) + 1)
  }

  const pending: CreatedRecipientRecord[] = []
  for (const [staffProfileId, assignmentCount] of countByStaff) {
    const recipients = await resolveTeacherPortalAccounts(db, school.id, [staffProfileId])
    if (recipients.length === 0) {
      continue
    }
    const created = await createNotificationsTransactional({
      type: "EXAMINATION_MARKS_ENTRY_OPENED",
      variables: {
        examinationName: meta.examinationName,
        classLabel: meta.classLabel,
        assignmentCount: String(assignmentCount),
        examinationId,
      },
      recipients,
      schoolId: school.id,
      tenantId: school.tenantId,
      actionParams: { examinationId },
      sourceModule: "examination",
      sourceEntityId: examinationId,
      idempotencyKey: examinationMarksEntryOpenedIdempotencyKey(examinationId, staffProfileId, openedAt),
    })
    if (!created.idempotent) {
      pending.push(...created.recipients)
    }
  }

  scheduleDeliverNotificationsAfterCreate(pending)
}

export function examinationMarksSubmittedIdempotencyKey(submissionId: string, revisionNumber: number): string {
  return `examination-marks-submitted:${submissionId}:rev:${revisionNumber}`
}

export async function notifyExaminationMarksSubmitted(
  school: ResolvedSchool,
  submissionId: string,
  revisionNumber: number,
): Promise<void> {
  const db = getDb()
  const [row] = await db
    .select({
      examinationId: examinations.id,
      examinationName: examStructureEntries.name,
      gradeName: grades.name,
      sectionName: sections.name,
      subjectName: subjects.name,
      submittedByStaffId: examinationMarksSubmissions.submittedByStaffId,
      evaluatorStaffId: examinationMarksAssignments.evaluatorStaffId,
    })
    .from(examinationMarksSubmissions)
    .innerJoin(
      examinationMarksAssignments,
      eq(examinationMarksAssignments.id, examinationMarksSubmissions.assignmentId),
    )
    .innerJoin(examinations, eq(examinations.id, examinationMarksAssignments.examinationId))
    .innerJoin(examStructureEntries, eq(examStructureEntries.id, examinations.structureEntryId))
    .innerJoin(grades, eq(grades.id, examinations.gradeId))
    .innerJoin(sections, eq(sections.id, examinations.sectionId))
    .innerJoin(subjects, eq(subjects.id, examinationMarksAssignments.subjectId))
    .where(
      and(eq(examinationMarksSubmissions.schoolId, school.id), eq(examinationMarksSubmissions.id, submissionId)),
    )
    .limit(1)

  if (!row) {
    return
  }

  const teacherStaffId = row.submittedByStaffId ?? row.evaluatorStaffId
  let teacherName = "A teacher"
  if (teacherStaffId) {
    const [teacher] = await db
      .select({ displayName: staffProfiles.displayName })
      .from(staffProfiles)
      .where(and(eq(staffProfiles.schoolId, school.id), eq(staffProfiles.id, teacherStaffId)))
      .limit(1)
    if (teacher?.displayName?.trim()) {
      teacherName = teacher.displayName.trim()
    }
  }

  const adminRecipients = await resolveSchoolAdminAccountsWithAction(db, school.id, "examination.marks.approve")
  if (adminRecipients.length === 0) {
    return
  }

  const classLabel = formatClassLabel(row.gradeName, row.sectionName)
  const created = await createNotificationsTransactional({
    type: "EXAMINATION_MARKS_SUBMITTED",
    variables: {
      teacherName,
      subjectName: row.subjectName,
      examinationName: row.examinationName,
      classLabel,
      examinationId: row.examinationId,
      submissionId,
    },
    recipients: adminRecipients,
    schoolId: school.id,
    tenantId: school.tenantId,
    actionParams: { examinationId: row.examinationId, submissionId },
    sourceModule: "examination",
    sourceEntityId: submissionId,
    idempotencyKey: examinationMarksSubmittedIdempotencyKey(submissionId, revisionNumber),
  })

  if (!created.idempotent) {
    scheduleDeliverNotificationsAfterCreate(created.recipients)
  }
}

export function examinationResultsPublishedStudentIdempotencyKey(
  examinationId: string,
  studentId: string,
  publicationVersion: number,
): string {
  return `examination-results-published:${examinationId}:${studentId}:v${publicationVersion}`
}

export async function notifyExaminationResultsPublished(
  school: ResolvedSchool,
  examinationId: string,
): Promise<void> {
  const db = getDb()
  const [publication] = await db
    .select({
      versionNumber: examinationPublications.versionNumber,
      resultsSnapshot: examinationPublications.resultsSnapshot,
    })
    .from(examinationPublications)
    .where(
      and(
        eq(examinationPublications.schoolId, school.id),
        eq(examinationPublications.examinationId, examinationId),
        eq(examinationPublications.status, "published"),
      ),
    )
    .orderBy(desc(examinationPublications.versionNumber))
    .limit(1)

  if (!publication) {
    return
  }

  const meta = await loadExaminationNotificationMeta(school.id, examinationId)
  if (!meta) {
    return
  }

  const snapshot = publication.resultsSnapshot as Array<{
    studentId: string
    studentName: string
  }> | null

  if (!Array.isArray(snapshot) || snapshot.length === 0) {
    return
  }

  const pending: CreatedRecipientRecord[] = []
  for (const student of snapshot) {
    if (!student.studentId) {
      continue
    }

    const studentRecipients = await resolveStudentPortalAccounts(db, school.id, [student.studentId])
    if (studentRecipients.length > 0) {
      const createdStudent = await createNotificationsTransactional({
        type: "EXAMINATION_RESULTS_PUBLISHED_STUDENT",
        variables: {
          examinationName: meta.examinationName,
          classLabel: meta.classLabel,
          examinationId,
        },
        recipients: studentRecipients,
        schoolId: school.id,
        tenantId: school.tenantId,
        actionParams: { examinationId },
        sourceModule: "examination",
        sourceEntityId: examinationId,
        idempotencyKey: examinationResultsPublishedStudentIdempotencyKey(
          examinationId,
          student.studentId,
          publication.versionNumber,
        ),
      })
      if (!createdStudent.idempotent) {
        pending.push(...createdStudent.recipients)
      }
    }

    const parentRecipients = await resolveGuardianPortalAccounts(db, school.id, [student.studentId])
    if (parentRecipients.length > 0) {
      const createdParent = await createNotificationsTransactional({
        type: "EXAMINATION_RESULTS_PUBLISHED_GUARDIAN",
        variables: {
          examinationName: meta.examinationName,
          classLabel: meta.classLabel,
          studentName: student.studentName,
          examinationId,
          studentId: student.studentId,
        },
        recipients: parentRecipients,
        schoolId: school.id,
        tenantId: school.tenantId,
        actionParams: { examinationId, studentId: student.studentId },
        sourceModule: "examination",
        sourceEntityId: examinationId,
        idempotencyKey: `${examinationResultsPublishedStudentIdempotencyKey(
          examinationId,
          student.studentId,
          publication.versionNumber,
        )}:parent`,
      })
      if (!createdParent.idempotent) {
        pending.push(...createdParent.recipients)
      }
    }
  }

  scheduleDeliverNotificationsAfterCreate(pending)
}