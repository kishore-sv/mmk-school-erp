import { and, eq } from "drizzle-orm"

import { getDb } from "../../db"
import { grades, sectionHomework, sections, subjects } from "../../db/schema"
import type { ResolvedSchool } from "../../middleware/tenant-host"
import { formatSchoolDateDisplay } from "../realtime/notifications/format-school-datetime"
import { scheduleDeliverNotificationsAfterCreate } from "../realtime/notifications/deliver-after-create.service"
import {
  createNotificationsTransactional,
  type CreatedRecipientRecord,
} from "../realtime/notifications/notification-create.service"
import {
  resolveGuardianPortalAccounts,
  resolveSectionStudentIds,
  resolveStudentPortalAccounts,
} from "../school/academic-notifications/recipient-resolution.service"

export function homeworkPublishedStudentIdempotencyKey(homeworkId: string): string {
  return `homework-published-student:${homeworkId}`
}

export function homeworkPublishedGuardianIdempotencyKey(homeworkId: string): string {
  return `homework-published-guardian:${homeworkId}`
}

export function shouldNotifyHomeworkPublished(previousStatus: string, nextStatus: string): boolean {
  return nextStatus === "published" && previousStatus !== "published"
}

async function loadHomeworkNotificationMeta(schoolId: string, homeworkId: string) {
  const [row] = await getDb()
    .select({
      academicYearId: sectionHomework.academicYearId,
      sectionId: sectionHomework.sectionId,
      homeworkDate: sectionHomework.homeworkDate,
      title: sectionHomework.title,
      subjectName: subjects.name,
      gradeName: grades.name,
      sectionName: sections.name,
    })
    .from(sectionHomework)
    .innerJoin(subjects, eq(subjects.id, sectionHomework.subjectId))
    .innerJoin(grades, eq(grades.id, sectionHomework.gradeId))
    .innerJoin(sections, eq(sections.id, sectionHomework.sectionId))
    .where(and(eq(sectionHomework.schoolId, schoolId), eq(sectionHomework.id, homeworkId)))
    .limit(1)
  if (!row) {
    return null
  }
  const classLabel = `${row.gradeName} ${row.sectionName}`.trim()
  return {
    academicYearId: row.academicYearId,
    sectionId: row.sectionId,
    homeworkDate: row.homeworkDate,
    homeworkDateDisplay: formatSchoolDateDisplay(row.homeworkDate),
    subjectName: row.subjectName,
    classLabel,
    title: row.title,
  }
}

export async function notifyHomeworkPublished(school: ResolvedSchool, homeworkId: string): Promise<void> {
  const meta = await loadHomeworkNotificationMeta(school.id, homeworkId)
  if (!meta) {
    return
  }

  const db = getDb()
  const studentIds = await resolveSectionStudentIds(
    db,
    school.id,
    meta.academicYearId,
    meta.sectionId,
  )
  if (studentIds.length === 0) {
    return
  }

  const pending: CreatedRecipientRecord[] = []
  const variables = {
    subjectName: meta.subjectName,
    classLabel: meta.classLabel,
    homeworkDateDisplay: meta.homeworkDateDisplay,
    homeworkTitle: meta.title,
    homeworkId,
    date: meta.homeworkDate,
  }
  const actionParams = { date: meta.homeworkDate, homeworkId }

  const studentRecipients = await resolveStudentPortalAccounts(db, school.id, studentIds)
  if (studentRecipients.length > 0) {
    const created = await createNotificationsTransactional({
      type: "HOMEWORK_PUBLISHED_STUDENT",
      variables,
      recipients: studentRecipients,
      schoolId: school.id,
      tenantId: school.tenantId,
      actionParams,
      sourceModule: "homework",
      sourceEntityId: homeworkId,
      idempotencyKey: homeworkPublishedStudentIdempotencyKey(homeworkId),
    })
    if (!created.idempotent) {
      pending.push(...created.recipients)
    }
  }

  const guardianRecipients = await resolveGuardianPortalAccounts(db, school.id, studentIds)
  if (guardianRecipients.length > 0) {
    const created = await createNotificationsTransactional({
      type: "HOMEWORK_PUBLISHED_GUARDIAN",
      variables,
      recipients: guardianRecipients,
      schoolId: school.id,
      tenantId: school.tenantId,
      actionParams,
      sourceModule: "homework",
      sourceEntityId: homeworkId,
      idempotencyKey: homeworkPublishedGuardianIdempotencyKey(homeworkId),
    })
    if (!created.idempotent) {
      pending.push(...created.recipients)
    }
  }

  if (pending.length > 0) {
    scheduleDeliverNotificationsAfterCreate(pending)
  }
}

export async function notifyHomeworkPublishedIfNeeded(
  school: ResolvedSchool,
  homeworkId: string,
  previousStatus: string,
  nextStatus: string,
): Promise<void> {
  if (!shouldNotifyHomeworkPublished(previousStatus, nextStatus)) {
    return
  }
  await notifyHomeworkPublished(school, homeworkId)
}