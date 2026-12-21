import { and, asc, desc, eq, gte, ilike, inArray, lte, or, sql } from "drizzle-orm"
import type { z } from "zod"

import type { Database } from "../../../db"
import { getDb } from "../../../db"
import {
  admissionApplications,
  admissionEnquiries,
  admissionEnquiryMessages,
  admissionEnquiryStatusHistory,
  storageUploads,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { assertCompletedEnquiryUpload } from "./admission-enquiry-uploads.service"
import {
  adminFollowUpSchema,
  adminInternalNoteSchema,
  adminReplySchema,
  adminStatusSchema,
  enquiryListQuerySchema,
  publicContactSchema,
} from "./admission-enquiries.schemas"
import { emailParentAboutEnquiry, notifyAdminsEnquiryInApp } from "./admission-notifications.service"
import { adminDisplayName, loadApplicationForSchool } from "./admissions.shared"
import { getPublishedAdmissionWebsite } from "./admission-public.service"
import { assertPublicContactRateLimit } from "./admission-public-enquiry-rate-limit"

type ListQuery = z.infer<typeof enquiryListQuerySchema>
type EnquiryStatus = (typeof admissionEnquiries.$inferSelect)["status"]
type EnquiryChannel = (typeof admissionEnquiries.$inferSelect)["channel"]

const MESSAGE_PREVIEW_LEN = 140

async function nextReferenceNumber(schoolId: string, channel: EnquiryChannel): Promise<string> {
  const prefix = channel === "public_contact" ? "PCE" : "ENQ"
  const [row] = await getDb()
    .select({ total: sql<number>`count(*)::int` })
    .from(admissionEnquiries)
    .where(and(eq(admissionEnquiries.schoolId, schoolId), eq(admissionEnquiries.channel, channel)))
  const n = (row?.total ?? 0) + 1
  return `${prefix}-${String(n).padStart(5, "0")}`
}

async function loadEnquiryForSchool(schoolId: string, enquiryId: string) {
  const [enquiry] = await getDb()
    .select()
    .from(admissionEnquiries)
    .where(and(eq(admissionEnquiries.id, enquiryId), eq(admissionEnquiries.schoolId, schoolId)))
    .limit(1)
  if (!enquiry) {
    throw new ApiError(404, "NOT_FOUND", "Enquiry not found.")
  }
  return enquiry
}

async function recordStatusChange(
  tx: Database,
  input: {
    enquiryId: string
    schoolId: string
    fromStatus: EnquiryStatus | null
    toStatus: EnquiryStatus
    actorKind: string
    actorId?: string | null
    note?: string | null
  },
) {
  await tx.insert(admissionEnquiryStatusHistory).values({
    enquiryId: input.enquiryId,
    schoolId: input.schoolId,
    fromStatus: input.fromStatus,
    toStatus: input.toStatus,
    actorKind: input.actorKind,
    actorId: input.actorId ?? null,
    note: input.note ?? null,
  })
}

function sortColumn(sortBy: ListQuery["sortBy"]) {
  if (sortBy === "createdAt") {
    return admissionEnquiries.createdAt
  }
  if (sortBy === "subject") {
    return admissionEnquiries.subject
  }
  return admissionEnquiries.updatedAt
}

function messagePreview(body: string): string {
  const trimmed = body.trim()
  if (trimmed.length <= MESSAGE_PREVIEW_LEN) {
    return trimmed
  }
  return `${trimmed.slice(0, MESSAGE_PREVIEW_LEN)}…`
}

async function mapLastAdminReplyExtras(enquiryIds: string[]) {
  if (enquiryIds.length === 0) {
    return new Map<string, { lastAdminReplyPreview: string | null; lastAdminReplyAt: string | null }>()
  }
  const db = getDb()
  const messages = await db
    .select()
    .from(admissionEnquiryMessages)
    .where(
      and(
        inArray(admissionEnquiryMessages.enquiryId, enquiryIds),
        eq(admissionEnquiryMessages.isInternal, false),
        eq(admissionEnquiryMessages.authorKind, "admin"),
      ),
    )
    .orderBy(desc(admissionEnquiryMessages.createdAt))

  const map = new Map<string, { lastAdminReplyPreview: string | null; lastAdminReplyAt: string | null }>()
  for (const id of enquiryIds) {
    map.set(id, { lastAdminReplyPreview: null, lastAdminReplyAt: null })
  }
  for (const msg of messages) {
    const entry = map.get(msg.enquiryId)
    if (!entry || entry.lastAdminReplyPreview) {
      continue
    }
    entry.lastAdminReplyPreview = messagePreview(msg.body)
    entry.lastAdminReplyAt = msg.createdAt.toISOString()
  }
  return map
}

async function latestPublicAdminMessageBody(enquiryId: string): Promise<string | null> {
  const [row] = await getDb()
    .select({ body: admissionEnquiryMessages.body })
    .from(admissionEnquiryMessages)
    .where(
      and(
        eq(admissionEnquiryMessages.enquiryId, enquiryId),
        eq(admissionEnquiryMessages.isInternal, false),
        eq(admissionEnquiryMessages.authorKind, "admin"),
      ),
    )
    .orderBy(desc(admissionEnquiryMessages.createdAt))
    .limit(1)
  return row?.body.trim() || null
}

async function mapListExtras(enquiryIds: string[]) {
  if (enquiryIds.length === 0) {
    return new Map<string, { hasAttachment: boolean; lastReplyAt: string | null; messagePreview: string | null }>()
  }
  const db = getDb()
  const messages = await db
    .select()
    .from(admissionEnquiryMessages)
    .where(and(inArray(admissionEnquiryMessages.enquiryId, enquiryIds), eq(admissionEnquiryMessages.isInternal, false)))
    .orderBy(admissionEnquiryMessages.createdAt)

  const map = new Map<string, { hasAttachment: boolean; lastReplyAt: string | null; messagePreview: string | null }>()
  for (const id of enquiryIds) {
    map.set(id, { hasAttachment: false, lastReplyAt: null, messagePreview: null })
  }
  for (const msg of messages) {
    const entry = map.get(msg.enquiryId)!
    if (!entry.messagePreview) {
      entry.messagePreview = messagePreview(msg.body)
    }
    entry.lastReplyAt = msg.createdAt.toISOString()
    if (msg.attachmentUploadId) {
      entry.hasAttachment = true
    }
  }
  return map
}

export async function listAdminEnquiries(school: ResolvedSchool, query: ListQuery) {
  const db = getDb()
  const conditions = [eq(admissionEnquiries.schoolId, school.id)]
  if (query.channel) {
    conditions.push(eq(admissionEnquiries.channel, query.channel))
  }
  if (query.status) {
    conditions.push(eq(admissionEnquiries.status, query.status))
  }
  if (query.createdFrom) {
    conditions.push(gte(admissionEnquiries.createdAt, new Date(`${query.createdFrom}T00:00:00.000Z`)))
  }
  if (query.createdTo) {
    conditions.push(lte(admissionEnquiries.createdAt, new Date(`${query.createdTo}T23:59:59.999Z`)))
  }
  if (query.q?.trim()) {
    const term = `%${query.q.trim()}%`
    conditions.push(
      or(
        ilike(admissionEnquiries.subject, term),
        ilike(admissionEnquiries.contactName, term),
        ilike(admissionEnquiries.contactEmail, term),
        ilike(admissionEnquiries.contactPhone, term),
        ilike(admissionEnquiries.referenceNumber, term),
      )!,
    )
  }

  const where = and(...conditions)
  const [countRow] = await db.select({ total: sql<number>`count(*)::int` }).from(admissionEnquiries).where(where)
  const total = countRow?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / query.pageSize))
  const order = query.sortDir === "asc" ? asc(sortColumn(query.sortBy)) : desc(sortColumn(query.sortBy))

  const rows = await db
    .select()
    .from(admissionEnquiries)
    .where(where)
    .orderBy(order)
    .limit(query.pageSize)
    .offset((query.page - 1) * query.pageSize)

  const extras = await mapListExtras(rows.map((r) => r.id))
  const applicationIds = rows.map((r) => r.applicationId).filter(Boolean) as string[]
  const appNumbers = new Map<string, string>()
  if (applicationIds.length > 0) {
    const apps = await db
      .select({ id: admissionApplications.id, applicationNumber: admissionApplications.applicationNumber })
      .from(admissionApplications)
      .where(inArray(admissionApplications.id, applicationIds))
    for (const app of apps) {
      appNumbers.set(app.id, app.applicationNumber)
    }
  }

  return {
    items: rows.map((row) => {
      const extra = extras.get(row.id)
      return {
        id: row.id,
        channel: row.channel,
        referenceNumber: row.referenceNumber,
        status: row.status,
        subject: row.subject,
        contactName: row.contactName,
        contactEmail: row.contactEmail,
        contactPhone: row.contactPhone,
        messagePreview: extra?.messagePreview ?? null,
        hasAttachment: extra?.hasAttachment ?? false,
        applicationId: row.applicationId,
        applicationNumber: row.applicationId ? appNumbers.get(row.applicationId) ?? null : null,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
        lastReplyAt: extra?.lastReplyAt ?? null,
      }
    }),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages,
    },
  }
}

async function mapMessagesForAdmin(schoolId: string, enquiryId: string, channel: EnquiryChannel) {
  const db = getDb()
  const rows = await db
    .select({
      message: admissionEnquiryMessages,
      upload: storageUploads,
    })
    .from(admissionEnquiryMessages)
    .leftJoin(storageUploads, eq(storageUploads.id, admissionEnquiryMessages.attachmentUploadId))
    .where(eq(admissionEnquiryMessages.enquiryId, enquiryId))
    .orderBy(admissionEnquiryMessages.createdAt)

  const adminIds = rows
    .filter((r) => r.message.authorKind === "admin" && r.message.authorId)
    .map((r) => r.message.authorId!)
  const adminNames = new Map<string, string>()
  for (const adminId of [...new Set(adminIds)]) {
    adminNames.set(adminId, await adminDisplayName(db, adminId))
  }

  const publicMessages = rows.filter((r) => !r.message.isInternal)
  const internalNotes = rows
    .filter((r) => r.message.isInternal)
    .map((r) => ({
      id: r.message.id,
      body: r.message.body,
      createdAt: r.message.createdAt.toISOString(),
      authorLabel: r.message.authorKind === "admin" && r.message.authorId ? adminNames.get(r.message.authorId) ?? "Administrator" : "System",
    }))

  const messages =
    channel === "parent_query"
      ? publicMessages.map(({ message, upload }) => ({
          id: message.id,
          authorKind: message.authorKind,
          body: message.body,
          createdAt: message.createdAt.toISOString(),
          senderLabel:
            message.authorKind === "admin"
              ? (message.authorId ? adminNames.get(message.authorId) : "Administrator")
              : message.authorKind === "applicant"
                ? "Parent"
                : "Visitor",
          attachment: upload
            ? {
                uploadId: upload.id,
                messageId: message.id,
                contentType: upload.contentType,
                fileName: `attachment.${upload.contentType.split("/").pop() ?? "file"}`,
              }
            : null,
        }))
      : publicMessages.length > 0
        ? [
            {
              id: publicMessages[0]!.message.id,
              authorKind: "visitor",
              body: publicMessages[0]!.message.body,
              createdAt: publicMessages[0]!.message.createdAt.toISOString(),
              senderLabel: "Visitor",
              attachment: publicMessages[0]!.upload
                ? {
                    uploadId: publicMessages[0]!.upload.id,
                    messageId: publicMessages[0]!.message.id,
                    contentType: publicMessages[0]!.upload.contentType,
                    fileName: `attachment.${publicMessages[0]!.upload.contentType.split("/").pop() ?? "file"}`,
                  }
                : null,
            },
          ]
        : []

  const history = await db
    .select()
    .from(admissionEnquiryStatusHistory)
    .where(eq(admissionEnquiryStatusHistory.enquiryId, enquiryId))
    .orderBy(admissionEnquiryStatusHistory.createdAt)

  return { messages, internalNotes, statusHistory: history.map((h) => ({
    id: h.id,
    fromStatus: h.fromStatus,
    toStatus: h.toStatus,
    actorKind: h.actorKind,
    note: h.note,
    createdAt: h.createdAt.toISOString(),
  })) }
}

export async function getAdminEnquiryDetail(school: ResolvedSchool, enquiryId: string) {
  const enquiry = await loadEnquiryForSchool(school.id, enquiryId)
  let applicationNumber: string | null = null
  if (enquiry.applicationId) {
    try {
      const app = await loadApplicationForSchool(school, enquiry.applicationId)
      applicationNumber = app.applicationNumber
    } catch {
      applicationNumber = null
    }
  }
  const mapped = await mapMessagesForAdmin(school.id, enquiryId, enquiry.channel)
  return {
    id: enquiry.id,
    channel: enquiry.channel,
    referenceNumber: enquiry.referenceNumber,
    status: enquiry.status,
    subject: enquiry.subject,
    contactName: enquiry.contactName,
    contactEmail: enquiry.contactEmail,
    contactPhone: enquiry.contactPhone,
    applicationId: enquiry.applicationId,
    applicationNumber,
    followUpOutcome: enquiry.followUpOutcome,
    createdAt: enquiry.createdAt.toISOString(),
    updatedAt: enquiry.updatedAt.toISOString(),
    ...mapped,
  }
}

export async function adminReplyToParentEnquiry(
  school: ResolvedSchool,
  adminId: string,
  enquiryId: string,
  body: z.infer<typeof adminReplySchema>,
) {
  const db = getDb()
  const enquiry = await loadEnquiryForSchool(school.id, enquiryId)
  if (enquiry.channel !== "parent_query") {
    throw new ApiError(409, "INVALID_STATE", "Public contact enquiries do not support threaded replies.")
  }

  if (body.attachmentUploadId) {
    await assertCompletedEnquiryUpload(school.id, body.attachmentUploadId, adminId)
  }

  const nextStatus = body.status ?? "waiting_for_parent"
  const now = new Date()

  await db.transaction(async (tx) => {
    await tx.insert(admissionEnquiryMessages).values({
      enquiryId,
      schoolId: school.id,
      authorKind: "admin",
      authorId: adminId,
      body: body.message.trim(),
      attachmentUploadId: body.attachmentUploadId ?? null,
      isInternal: false,
    })
    if (enquiry.status !== nextStatus) {
      await recordStatusChange(tx, {
        enquiryId,
        schoolId: school.id,
        fromStatus: enquiry.status,
        toStatus: nextStatus,
        actorKind: "admin",
        actorId: adminId,
      })
    }
    await tx
      .update(admissionEnquiries)
      .set({ status: nextStatus, updatedAt: now })
      .where(eq(admissionEnquiries.id, enquiryId))
  })

  const schoolName = school.name
  await emailParentAboutEnquiry({
    school,
    to: enquiry.contactEmail,
    subject: `Re: ${enquiry.subject} (${enquiry.referenceNumber})`,
    text: `${schoolName} replied to your admissions query:\n\n${body.message.trim()}\n\nReference: ${enquiry.referenceNumber}`,
    html: `<p><strong>${schoolName}</strong> replied to your admissions query (${enquiry.referenceNumber}):</p><p>${body.message.trim().replace(/\n/g, "<br>")}</p>`,
    jobType: "admission.enquiry.admin_reply",
    idempotencyKey: `admission-enquiry-admin-reply:${enquiryId}:${now.getTime()}`,
  })

  return getAdminEnquiryDetail(school, enquiryId)
}

export async function adminUpdateEnquiryStatus(
  school: ResolvedSchool,
  adminId: string,
  enquiryId: string,
  body: z.infer<typeof adminStatusSchema>,
) {
  const enquiry = await loadEnquiryForSchool(school.id, enquiryId)
  if (enquiry.status === body.status) {
    return getAdminEnquiryDetail(school, enquiryId)
  }
  const parentReplyNote = body.note?.trim() || null
  const db = getDb()
  await db.transaction(async (tx) => {
    if (enquiry.channel === "parent_query" && parentReplyNote) {
      await tx.insert(admissionEnquiryMessages).values({
        enquiryId,
        schoolId: school.id,
        authorKind: "admin",
        authorId: adminId,
        body: parentReplyNote,
        isInternal: false,
      })
    }
    await recordStatusChange(tx, {
      enquiryId,
      schoolId: school.id,
      fromStatus: enquiry.status,
      toStatus: body.status,
      actorKind: "admin",
      actorId: adminId,
      note: parentReplyNote,
    })
    await tx
      .update(admissionEnquiries)
      .set({ status: body.status, updatedAt: new Date() })
      .where(eq(admissionEnquiries.id, enquiryId))
  })

  if (
    enquiry.channel === "parent_query" &&
    (body.status === "resolved" || (enquiry.status === "resolved" && body.status === "open"))
  ) {
    const action = body.status === "resolved" ? "resolved" : "reopened"
    const replyBody =
      body.status === "resolved"
        ? parentReplyNote ?? (await latestPublicAdminMessageBody(enquiryId))
        : null
    const replyTextBlock = replyBody
      ? `\n\nReply from ${school.name}:\n${replyBody}\n`
      : ""
    const replyHtmlBlock = replyBody
      ? `<p><strong>Reply from ${school.name}:</strong></p><p>${replyBody.replace(/\n/g, "<br>")}</p>`
      : ""
    await emailParentAboutEnquiry({
      school,
      to: enquiry.contactEmail,
      subject: `Admissions query ${action}: ${enquiry.referenceNumber}`,
      text: `Your admissions query (${enquiry.referenceNumber}) was marked as ${action} by ${school.name}.${replyTextBlock}`,
      html: `<p>Your admissions query (<strong>${enquiry.referenceNumber}</strong>) was marked as <strong>${action}</strong> by ${school.name}.</p>${replyHtmlBlock}`,
      jobType: `admission.enquiry.${action}`,
      idempotencyKey: `admission-enquiry-status-email:${enquiryId}:${body.status}:${parentReplyNote ? "with-reply" : "plain"}`,
    })
  }

  return getAdminEnquiryDetail(school, enquiryId)
}

export async function adminAddInternalNote(
  school: ResolvedSchool,
  adminId: string,
  enquiryId: string,
  body: z.infer<typeof adminInternalNoteSchema>,
) {
  await loadEnquiryForSchool(school.id, enquiryId)
  await getDb().insert(admissionEnquiryMessages).values({
    enquiryId,
    schoolId: school.id,
    authorKind: "admin",
    authorId: adminId,
    body: body.body.trim(),
    isInternal: true,
  })
  await getDb()
    .update(admissionEnquiries)
    .set({ updatedAt: new Date() })
    .where(eq(admissionEnquiries.id, enquiryId))
  return getAdminEnquiryDetail(school, enquiryId)
}

export async function adminRecordPublicFollowUp(
  school: ResolvedSchool,
  adminId: string,
  enquiryId: string,
  body: z.infer<typeof adminFollowUpSchema>,
) {
  const enquiry = await loadEnquiryForSchool(school.id, enquiryId)
  if (enquiry.channel !== "public_contact") {
    throw new ApiError(409, "INVALID_STATE", "Follow-up outcome applies to public contact enquiries only.")
  }
  const nextStatus = body.status ?? enquiry.status
  const db = getDb()
  await db.transaction(async (tx) => {
    await tx
      .update(admissionEnquiries)
      .set({
        followUpOutcome: body.followUpOutcome.trim(),
        status: nextStatus,
        updatedAt: new Date(),
      })
      .where(eq(admissionEnquiries.id, enquiryId))
    if (enquiry.status !== nextStatus) {
      await recordStatusChange(tx, {
        enquiryId,
        schoolId: school.id,
        fromStatus: enquiry.status,
        toStatus: nextStatus,
        actorKind: "admin",
        actorId: adminId,
        note: body.followUpOutcome.trim().slice(0, 500),
      })
    }
  })
  return getAdminEnquiryDetail(school, enquiryId)
}

export async function createPublicContactEnquiry(
  school: ResolvedSchool,
  ipAddress: string,
  input: z.infer<typeof publicContactSchema>,
  publicActorId: string,
) {
  assertPublicContactRateLimit(ipAddress, school.id)
  if (input.attachmentUploadId) {
    await assertCompletedEnquiryUpload(school.id, input.attachmentUploadId, publicActorId)
  }

  const db = getDb()
  const referenceNumber = await nextReferenceNumber(school.id, "public_contact")
  const website = await getPublishedAdmissionWebsite(school)
  const supportEmail = website.school.email?.trim()
  if (!supportEmail) {
    throw new ApiError(409, "MISCONFIGURED", "School enquiry email is not configured.")
  }

  const created = await db.transaction(async (tx) => {
    const [enquiry] = await tx
      .insert(admissionEnquiries)
      .values({
        schoolId: school.id,
        applicantAccountId: null,
        applicationId: null,
        channel: "public_contact",
        referenceNumber,
        status: "open",
        contactName: input.contactName.trim(),
        contactEmail: input.contactEmail.trim().toLowerCase(),
        contactPhone: input.contactPhone.trim(),
        subject: input.subject.trim(),
      })
      .returning()

    await tx.insert(admissionEnquiryMessages).values({
      enquiryId: enquiry!.id,
      schoolId: school.id,
      authorKind: "visitor",
      authorId: null,
      body: input.message.trim(),
      attachmentUploadId: input.attachmentUploadId ?? null,
      isInternal: false,
    })

    await recordStatusChange(tx, {
      enquiryId: enquiry!.id,
      schoolId: school.id,
      fromStatus: null,
      toStatus: "open",
      actorKind: "visitor",
      actorId: null,
    })

    await notifyAdminsEnquiryInApp({
      school,
      type: "ADMISSION_PUBLIC_ENQUIRY_RECEIVED",
      variables: { subject: input.subject.trim(), enquiryId: enquiry!.id },
      enquiryId: enquiry!.id,
      idempotencyKey: `admission-public-enquiry:${enquiry!.id}`,
      executor: tx,
    })

    return enquiry!
  })

  try {
    await emailParentAboutEnquiry({
      school,
      to: supportEmail,
      subject: `New public enquiry: ${created.subject} (${created.referenceNumber})`,
      text: `New public contact enquiry for ${school.name}\n\nFrom: ${created.contactName}\nEmail: ${created.contactEmail}\nPhone: ${created.contactPhone ?? "-"}\nSubject: ${created.subject}\n\n${input.message.trim()}\n\nReference: ${created.referenceNumber}`,
      html: `<p><strong>New public contact enquiry</strong> for ${school.name}</p><p>Reference: ${created.referenceNumber}</p><p>From: ${created.contactName}<br>Email: ${created.contactEmail}<br>Phone: ${created.contactPhone ?? "-"}</p><p><strong>${created.subject}</strong></p><p>${input.message.trim().replace(/\n/g, "<br>")}</p>`,
      jobType: "admission.public_enquiry.notify_school",
      idempotencyKey: `admission-public-enquiry-email:${created.id}`,
    })
  } catch {
    /* stored */
  }

  return {
    id: created.id,
    referenceNumber: created.referenceNumber,
    message: "Thank you. Your enquiry has been received.",
  }
}

export async function listApplicantEnquiries(school: ResolvedSchool, applicantAccountId: string) {
  const rows = await getDb()
    .select()
    .from(admissionEnquiries)
    .where(
      and(
        eq(admissionEnquiries.schoolId, school.id),
        eq(admissionEnquiries.applicantAccountId, applicantAccountId),
        eq(admissionEnquiries.channel, "parent_query"),
      ),
    )
    .orderBy(desc(admissionEnquiries.updatedAt))
  const adminReplies = await mapLastAdminReplyExtras(rows.map((row) => row.id))
  return {
    items: rows.map((row) => {
      const reply = adminReplies.get(row.id)
      return {
        id: row.id,
        referenceNumber: row.referenceNumber,
        status: row.status,
        subject: row.subject,
        contactName: row.contactName,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
        lastAdminReplyPreview: reply?.lastAdminReplyPreview ?? null,
        lastAdminReplyAt: reply?.lastAdminReplyAt ?? null,
      }
    }),
  }
}

export async function getApplicantEnquiry(school: ResolvedSchool, applicantAccountId: string, enquiryId: string) {
  const enquiry = await loadEnquiryForSchool(school.id, enquiryId)
  if (enquiry.applicantAccountId !== applicantAccountId || enquiry.channel !== "parent_query") {
    throw new ApiError(404, "NOT_FOUND", "Query not found.")
  }

  const messages = await getDb()
    .select({
      message: admissionEnquiryMessages,
      upload: storageUploads,
    })
    .from(admissionEnquiryMessages)
    .leftJoin(storageUploads, eq(storageUploads.id, admissionEnquiryMessages.attachmentUploadId))
    .where(and(eq(admissionEnquiryMessages.enquiryId, enquiryId), eq(admissionEnquiryMessages.isInternal, false)))
    .orderBy(admissionEnquiryMessages.createdAt)

  return {
    id: enquiry.id,
    referenceNumber: enquiry.referenceNumber,
    status: enquiry.status,
    subject: enquiry.subject,
    contactName: enquiry.contactName,
    contactEmail: enquiry.contactEmail,
    contactPhone: enquiry.contactPhone,
    messages: messages.map(({ message, upload }) => ({
      id: message.id,
      authorKind: message.authorKind,
      body: message.body,
      createdAt: message.createdAt.toISOString(),
      attachment: upload
        ? { uploadId: upload.id, messageId: message.id, contentType: upload.contentType }
        : null,
    })),
  }
}

export async function createApplicantEnquiry(
  school: ResolvedSchool,
  applicantAccountId: string,
  input: {
    contactName: string
    contactEmail: string
    contactPhone?: string
    subject: string
    message: string
    attachmentUploadId?: string
    applicationId?: string
  },
) {
  if (input.attachmentUploadId) {
    await assertCompletedEnquiryUpload(school.id, input.attachmentUploadId, applicantAccountId)
  }
  if (input.applicationId) {
    const app = await loadApplicationForSchool(school, input.applicationId)
    if (app.applicantAccountId !== applicantAccountId) {
      throw new ApiError(403, "FORBIDDEN", "Application not linked to this account.")
    }
  }

  const db = getDb()
  const referenceNumber = await nextReferenceNumber(school.id, "parent_query")
  return db.transaction(async (tx) => {
    const [enquiry] = await tx
      .insert(admissionEnquiries)
      .values({
        schoolId: school.id,
        applicantAccountId,
        applicationId: input.applicationId ?? null,
        channel: "parent_query",
        referenceNumber,
        status: "open",
        contactName: input.contactName.trim(),
        contactEmail: input.contactEmail.trim().toLowerCase(),
        contactPhone: input.contactPhone?.trim() ?? null,
        subject: input.subject.trim(),
      })
      .returning()

    await tx.insert(admissionEnquiryMessages).values({
      enquiryId: enquiry!.id,
      schoolId: school.id,
      authorKind: "applicant",
      authorId: applicantAccountId,
      body: input.message.trim(),
      attachmentUploadId: input.attachmentUploadId ?? null,
      isInternal: false,
    })

    await recordStatusChange(tx, {
      enquiryId: enquiry!.id,
      schoolId: school.id,
      fromStatus: null,
      toStatus: "open",
      actorKind: "applicant",
      actorId: applicantAccountId,
    })

    await notifyAdminsEnquiryInApp({
      school,
      type: "ADMISSION_PARENT_ENQUIRY_NEW",
      variables: { subject: input.subject.trim(), enquiryId: enquiry!.id },
      enquiryId: enquiry!.id,
      idempotencyKey: `admission-enquiry:${enquiry!.id}`,
      executor: tx,
    })

    return { id: enquiry!.id, referenceNumber }
  })
}

export async function replyApplicantEnquiry(
  school: ResolvedSchool,
  applicantAccountId: string,
  enquiryId: string,
  body: string,
  attachmentUploadId?: string,
) {
  const db = getDb()
  const enquiry = await loadEnquiryForSchool(school.id, enquiryId)
  if (enquiry.applicantAccountId !== applicantAccountId || enquiry.channel !== "parent_query") {
    throw new ApiError(404, "NOT_FOUND", "Query not found.")
  }
  if (enquiry.status === "resolved") {
    throw new ApiError(409, "INVALID_STATE", "This query has been resolved.")
  }
  if (attachmentUploadId) {
    await assertCompletedEnquiryUpload(school.id, attachmentUploadId, applicantAccountId)
  }

  await db.transaction(async (tx) => {
    await tx.insert(admissionEnquiryMessages).values({
      enquiryId,
      schoolId: school.id,
      authorKind: "applicant",
      authorId: applicantAccountId,
      body: body.trim(),
      attachmentUploadId: attachmentUploadId ?? null,
      isInternal: false,
    })
    if (enquiry.status !== "open") {
      await recordStatusChange(tx, {
        enquiryId,
        schoolId: school.id,
        fromStatus: enquiry.status,
        toStatus: "open",
        actorKind: "applicant",
        actorId: applicantAccountId,
      })
    }
    await tx
      .update(admissionEnquiries)
      .set({ status: "open", updatedAt: new Date() })
      .where(eq(admissionEnquiries.id, enquiryId))
  })

  await notifyAdminsEnquiryInApp({
    school,
    type: "ADMISSION_PARENT_ENQUIRY_REPLY",
    variables: { subject: enquiry.subject, enquiryId },
    enquiryId,
    idempotencyKey: `admission-enquiry-parent-reply:${enquiryId}:${Date.now()}`,
  })

  return { ok: true }
}