import { and, desc, eq, gte, ilike, lte, or, sql } from "drizzle-orm"
import type { z } from "zod"

import { getDb } from "../../../db"
import {
  adminComposedEmails,
  adminEmailAttachments,
  emailJobs,
  emailWebhookEvents,
} from "../../../db/schema"
import { ApiError } from "../errors"
import type { sentListQuerySchema } from "./admin-email.schemas"

function escapeIlike(value: string): string {
  return value.replace(/[%_\\]/g, "\\$&")
}

export async function listSentEmails(query: z.infer<typeof sentListQuerySchema>) {
  const offset = (query.page - 1) * query.pageSize
  const filters = []

  if (query.senderId) {
    filters.push(eq(adminComposedEmails.senderId, query.senderId))
  }
  if (query.status) {
    filters.push(eq(adminComposedEmails.status, query.status as (typeof adminComposedEmails.$inferSelect)["status"]))
  }
  if (query.fromDate) {
    filters.push(gte(adminComposedEmails.createdAt, new Date(query.fromDate)))
  }
  if (query.toDate) {
    filters.push(lte(adminComposedEmails.createdAt, new Date(query.toDate)))
  }
  if (query.q?.trim()) {
    const pattern = `%${escapeIlike(query.q.trim())}%`
    filters.push(
      or(
        ilike(adminComposedEmails.subject, pattern),
        sql`${adminComposedEmails.toAddresses}::text ilike ${pattern}`,
      )!,
    )
  }

  const where = filters.length ? and(...filters) : undefined

  const countRows = await getDb()
    .select({ count: sql<number>`count(*)::int` })
    .from(adminComposedEmails)
    .where(where)
  const total = countRows[0]?.count ?? 0

  const rows = await getDb()
    .select({
      id: adminComposedEmails.id,
      createdAt: adminComposedEmails.createdAt,
      fromDisplayName: adminComposedEmails.fromDisplayName,
      fromAddress: adminComposedEmails.fromAddress,
      toAddresses: adminComposedEmails.toAddresses,
      subject: adminComposedEmails.subject,
      textBody: adminComposedEmails.textBody,
      status: adminComposedEmails.status,
      emailJobId: adminComposedEmails.emailJobId,
      resendEmailId: adminComposedEmails.resendEmailId,
    })
    .from(adminComposedEmails)
    .where(where)
    .orderBy(desc(adminComposedEmails.createdAt))
    .limit(query.pageSize)
    .offset(offset)

  const emails = rows.map((row) => {
    const previewSource = row.textBody.trim().replace(/\s+/g, " ")
    const preview =
      previewSource.length > 140 ? `${previewSource.slice(0, 137)}…` : previewSource
    return {
      id: row.id,
      date: row.createdAt.toISOString(),
      from: `${row.fromDisplayName} <${row.fromAddress}>`,
      to: row.toAddresses,
      subject: row.subject,
      preview,
      status: row.status,
      emailJobId: row.emailJobId,
      resendEmailId: row.resendEmailId,
    }
  })

  return {
    emails,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  }
}

export async function getSentEmailDetail(id: string) {
  const [row] = await getDb()
    .select()
    .from(adminComposedEmails)
    .where(eq(adminComposedEmails.id, id))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "Email not found.")
  }

  const attachments = await getDb()
    .select({
      id: adminEmailAttachments.id,
      storageUploadId: adminEmailAttachments.storageUploadId,
      originalFilename: adminEmailAttachments.originalFilename,
      mimeType: adminEmailAttachments.mimeType,
      fileSize: adminEmailAttachments.fileSize,
    })
    .from(adminEmailAttachments)
    .where(eq(adminEmailAttachments.composedEmailId, id))

  let job: { status: string; providerMessageId: string | null; lastError: string | null } | null =
    null
  if (row.emailJobId) {
    const [jobRow] = await getDb()
      .select({
        status: emailJobs.status,
        providerMessageId: emailJobs.providerMessageId,
        lastError: emailJobs.lastError,
      })
      .from(emailJobs)
      .where(eq(emailJobs.id, row.emailJobId))
      .limit(1)
    job = jobRow ?? null
  }

  const webhookEvents = row.emailJobId
    ? await getDb()
        .select({
          eventType: emailWebhookEvents.eventType,
          createdAt: emailWebhookEvents.createdAt,
          processError: emailWebhookEvents.processError,
        })
        .from(emailWebhookEvents)
        .where(eq(emailWebhookEvents.emailJobId, row.emailJobId))
        .orderBy(emailWebhookEvents.createdAt)
    : []

  const deliveryDelayed = webhookEvents.some((e) => e.eventType === "email.delivery_delayed")

  return {
    id: row.id,
    from: { displayName: row.fromDisplayName, address: row.fromAddress },
    to: row.toAddresses,
    cc: row.ccAddresses,
    bcc: row.bccAddresses,
    replyTo: row.replyTo,
    subject: row.subject,
    htmlBody: row.htmlBody,
    textBody: row.textBody,
    status: row.status,
    queueStatus: job?.status ?? null,
    resendEmailId: row.resendEmailId ?? job?.providerMessageId ?? null,
    lastError: job?.lastError ?? null,
    deliveryDelayed,
    attachments,
    createdAt: row.createdAt.toISOString(),
    queuedAt: row.queuedAt?.toISOString() ?? null,
    sentAt: row.sentAt?.toISOString() ?? null,
    deliveredAt: row.deliveredAt?.toISOString() ?? null,
    webhookEvents: webhookEvents.map((e) => ({
      eventType: e.eventType,
      createdAt: e.createdAt.toISOString(),
      processError: e.processError,
    })),
  }
}