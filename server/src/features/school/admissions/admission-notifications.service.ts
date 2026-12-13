import type { Database } from "../../../db"
import { getDb } from "../../../db"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { enqueueEmail } from "../../../queue/email-queue"
import { scheduleDeliverNotificationsAfterCreate } from "../../realtime/notifications/deliver-after-create.service"
import {
  createNotificationsTransactional,
  type CreatedRecipientRecord,
} from "../../realtime/notifications/notification-create.service"
import type { NotificationTypeKey } from "../../realtime/notifications/notification-registry"
import { resolveSchoolAdminsForAdmissionAlerts, resolveSchoolAdminsForEnquiryAlerts } from "./admissions.shared"

export async function notifyAdminsInApp(input: {
  school: ResolvedSchool
  type: NotificationTypeKey
  variables: Record<string, string>
  applicationId: string
  idempotencyKey: string
  executor?: Database
}): Promise<CreatedRecipientRecord[]> {
  const db = input.executor ?? getDb()
  const recipients = await resolveSchoolAdminsForAdmissionAlerts(db, input.school.id)
  if (recipients.length === 0) {
    return []
  }
  const created = await createNotificationsTransactional(
    {
      type: input.type,
      variables: input.variables,
      recipients,
      schoolId: input.school.id,
      tenantId: input.school.tenantId,
      actionParams: { applicationId: input.applicationId },
      sourceModule: "admissions",
      sourceEntityId: input.applicationId,
      idempotencyKey: input.idempotencyKey,
    },
    db,
  )
  scheduleDeliverNotificationsAfterCreate(created.recipients)
  return created.recipients
}

export async function notifyAdminsEnquiryInApp(input: {
  school: ResolvedSchool
  type: NotificationTypeKey
  variables: Record<string, string>
  enquiryId: string
  idempotencyKey: string
  executor?: Database
}): Promise<CreatedRecipientRecord[]> {
  const db = input.executor ?? getDb()
  const recipients = await resolveSchoolAdminsForEnquiryAlerts(db, input.school.id)
  if (recipients.length === 0) {
    return []
  }
  const created = await createNotificationsTransactional(
    {
      type: input.type,
      variables: input.variables,
      recipients,
      schoolId: input.school.id,
      tenantId: input.school.tenantId,
      actionParams: { enquiryId: input.enquiryId },
      sourceModule: "admissions",
      sourceEntityId: input.enquiryId,
      idempotencyKey: input.idempotencyKey,
    },
    db,
  )
  scheduleDeliverNotificationsAfterCreate(created.recipients)
  return created.recipients
}

export async function emailParentAboutEnquiry(input: {
  school: ResolvedSchool
  to: string
  subject: string
  text: string
  html: string
  jobType: string
  idempotencyKey: string
}): Promise<void> {
  try {
    await enqueueEmail({
      priority: "high",
      jobType: input.jobType,
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
      schoolId: input.school.id,
      idempotencyKey: input.idempotencyKey,
    })
  } catch {
    /* enquiry/reply is already stored */
  }
}

export async function emailParentAboutApplication(input: {
  school: ResolvedSchool
  to: string
  subject: string
  text: string
  html: string
  jobType: string
  idempotencyKey: string
}): Promise<void> {
  await enqueueEmail({
    priority: "high",
    jobType: input.jobType,
    to: input.to,
    subject: input.subject,
    text: input.text,
    html: input.html,
    schoolId: input.school.id,
    idempotencyKey: input.idempotencyKey,
  })
}