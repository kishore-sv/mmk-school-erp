import { randomBytes } from "node:crypto"

import { and, count, desc, eq, gte, ilike, lte, or } from "drizzle-orm"
import { z } from "zod"

import { env } from "../../config"
import { getDb } from "../../db"
import { log } from "../../utils/logger"
import {
  schoolAdminAccounts,
  schools,
  storageUploads,
  supportTicketAttachments,
  supportTicketHistory,
  supportTicketMessages,
  supportTickets,
} from "../../db/schema"
import type { ResolvedSchool } from "../../middleware/tenant-host"
import { createStorageProvider } from "../../storage"
import { enqueueEmail } from "../../queue/email-queue"
import { insertAudit } from "../platform/audit/audit.repository"
import { insertSchoolAudit } from "../school/audit"
import { ApiError } from "../platform/errors"
import { buildSupportTicketNotificationEmail, supportTicketNotifyEmail } from "./support-ticket-email"
import { assertCompletedUploadForSchool } from "./support-ticket-uploads.service"
import {
  createSupportTicketSchema,
  platformListTicketsQuerySchema,
  postTicketMessageSchema,
  schoolListTicketsQuerySchema,
  type SupportTicketStatus,
  updateTicketStatusSchema,
} from "./support-tickets.schemas"

type RequestMeta = {
  ipAddress?: string | null
  userAgent?: string | null
  correlationId?: string | null
}

async function generateTicketNumber(tx: {
  select: ReturnType<typeof getDb>["select"]
}): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, "")
    const suffix = randomBytes(3).toString("hex").toUpperCase()
    const ticketNumber = `MMK-${date}-${suffix}`
    const [existing] = await tx
      .select({ id: supportTickets.id })
      .from(supportTickets)
      .where(eq(supportTickets.ticketNumber, ticketNumber))
      .limit(1)
    if (!existing) {
      return ticketNumber
    }
  }
  throw new ApiError(500, "INTERNAL_ERROR", "Could not allocate a ticket number.")
}

function ticketListSelect() {
  return {
    id: supportTickets.id,
    ticketNumber: supportTickets.ticketNumber,
    schoolId: supportTickets.schoolId,
    subject: supportTickets.subject,
    status: supportTickets.status,
    createdAt: supportTickets.createdAt,
    updatedAt: supportTickets.updatedAt,
    createdByAdminId: supportTickets.createdByAdminId,
  }
}

export async function createTicket(
  school: ResolvedSchool,
  adminId: string,
  body: z.infer<typeof createSupportTicketSchema>,
  meta: RequestMeta,
) {
  const parsed = createSupportTicketSchema.parse(body)
  let attachment:
    | { uploadId: string; fileName: string; mimeType: string; fileSize: string }
    | undefined
  if (parsed.attachmentUploadId) {
    const fileName = parsed.attachmentFileName?.trim() || "attachment"
    const upload = await assertCompletedUploadForSchool(school.id, adminId, parsed.attachmentUploadId)
    attachment = {
      uploadId: upload.uploadId,
      fileName: parsed.attachmentFileName?.trim() || fileName,
      mimeType: upload.mimeType,
      fileSize: upload.fileSize,
    }
  }

  const db = getDb()
  const result = await db.transaction(async (tx) => {
    const ticketNumber = await generateTicketNumber(tx)
    const [ticket] = await tx
      .insert(supportTickets)
      .values({
        ticketNumber,
        schoolId: school.id,
        createdByAdminId: adminId,
        subject: parsed.subject,
        description: parsed.description,
        status: "open",
      })
      .returning()
    if (!ticket) {
      throw new ApiError(500, "INTERNAL_ERROR", "Ticket could not be created.")
    }

    await tx.insert(supportTicketHistory).values({
      ticketId: ticket.id,
      schoolId: school.id,
      actorId: adminId,
      actorRole: "school_admin",
      action: "created",
      newValue: "open",
    })

    if (attachment) {
      await tx.insert(supportTicketAttachments).values({
        ticketId: ticket.id,
        schoolId: school.id,
        storageUploadId: attachment.uploadId,
        originalFilename: attachment.fileName,
        mimeType: attachment.mimeType,
        fileSize: attachment.fileSize,
      })
    }

    return ticket
  })

  const [schoolRow] = await db.select().from(schools).where(eq(schools.id, school.id)).limit(1)
  const [adminRow] = await db
    .select({ name: schoolAdminAccounts.fullName, email: schoolAdminAccounts.email })
    .from(schoolAdminAccounts)
    .where(eq(schoolAdminAccounts.id, adminId))
    .limit(1)

  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: adminId,
    action: "school.support_ticket_created",
    entityType: "support_ticket",
    entityId: result.id,
    afterData: { ticketNumber: result.ticketNumber, subject: result.subject },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })

  try {
    const email = buildSupportTicketNotificationEmail({
      ticketId: result.id,
      ticketNumber: result.ticketNumber,
      schoolName: schoolRow?.name ?? school.id,
      schoolCode: schoolRow?.schoolCode ?? "",
      subject: result.subject,
      description: result.description,
      submittedByName: adminRow?.name ?? "School Admin",
      submittedByEmail: adminRow?.email ?? "",
      submittedAt: result.createdAt.toISOString(),
      hasAttachment: Boolean(attachment),
    })
    await enqueueEmail({
      priority: "high",
      jobType: "support.ticket_created",
      to: supportTicketNotifyEmail(),
      subject: email.subject,
      text: email.text,
      html: email.html,
      idempotencyKey: `support-ticket:${result.id}`,
      schoolId: school.id,
      correlationId: meta.correlationId,
    })
  } catch (error) {
    log("error", "support ticket notification enqueue failed", {
      ticketId: result.id,
      error: error instanceof Error ? error.message : "unknown",
    })
  }

  return await getTicketForSchool(school.id, result.id)
}

export async function listTicketsForSchool(schoolId: string, query: z.infer<typeof schoolListTicketsQuerySchema>) {
  const parsed = schoolListTicketsQuerySchema.parse(query)
  const filters = [eq(supportTickets.schoolId, schoolId)]
  if (parsed.status) {
    filters.push(eq(supportTickets.status, parsed.status))
  }
  if (parsed.q?.trim()) {
    const pattern = `%${parsed.q.trim()}%`
    filters.push(or(ilike(supportTickets.ticketNumber, pattern), ilike(supportTickets.subject, pattern))!)
  }
  const where = and(...filters)
  const db = getDb()
  const countRows = await db.select({ total: count() }).from(supportTickets).where(where)
  const total = Number(countRows[0]?.total ?? 0)
  const offset = (parsed.page - 1) * parsed.pageSize
  const rows = await db
    .select(ticketListSelect())
    .from(supportTickets)
    .where(where)
    .orderBy(desc(supportTickets.updatedAt))
    .limit(parsed.pageSize)
    .offset(offset)
  return {
    tickets: rows,
    pagination: {
      page: parsed.page,
      pageSize: parsed.pageSize,
      total: Number(total),
      totalPages: Math.max(1, Math.ceil(Number(total) / parsed.pageSize)),
    },
  }
}

async function loadTicketCore(ticketId: string, schoolId?: string) {
  const filters = [eq(supportTickets.id, ticketId)]
  if (schoolId) {
    filters.push(eq(supportTickets.schoolId, schoolId))
  }
  const [row] = await getDb()
    .select()
    .from(supportTickets)
    .where(and(...filters))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "Ticket not found.")
  }
  return row
}

export async function getTicketForSchool(schoolId: string, ticketId: string) {
  const ticket = await loadTicketCore(ticketId, schoolId)
  return assembleTicketDetail(ticket, { includeInternalMessages: false })
}

export async function getTicketForPlatform(ticketId: string) {
  const ticket = await loadTicketCore(ticketId)
  return assembleTicketDetail(ticket, { includeInternalMessages: true })
}

async function assembleTicketDetail(
  ticket: typeof supportTickets.$inferSelect,
  options: { includeInternalMessages: boolean },
) {
  const db = getDb()
  const [school] = await db
    .select({
      id: schools.id,
      name: schools.name,
      schoolCode: schools.schoolCode,
      email: schools.email,
      phone: schools.phone,
    })
    .from(schools)
    .where(eq(schools.id, ticket.schoolId))
    .limit(1)
  const [creator] = await db
    .select({ id: schoolAdminAccounts.id, name: schoolAdminAccounts.fullName, email: schoolAdminAccounts.email })
    .from(schoolAdminAccounts)
    .where(eq(schoolAdminAccounts.id, ticket.createdByAdminId))
    .limit(1)
  const [attachment] = await db
    .select({
      id: supportTicketAttachments.id,
      originalFilename: supportTicketAttachments.originalFilename,
      mimeType: supportTicketAttachments.mimeType,
      fileSize: supportTicketAttachments.fileSize,
    })
    .from(supportTicketAttachments)
    .where(eq(supportTicketAttachments.ticketId, ticket.id))
    .limit(1)
  const history = await db
    .select()
    .from(supportTicketHistory)
    .where(eq(supportTicketHistory.ticketId, ticket.id))
    .orderBy(supportTicketHistory.createdAt)
  const messageRows = await db
    .select()
    .from(supportTicketMessages)
    .where(
      options.includeInternalMessages
        ? eq(supportTicketMessages.ticketId, ticket.id)
        : and(eq(supportTicketMessages.ticketId, ticket.id), eq(supportTicketMessages.visibility, "public")),
    )
    .orderBy(supportTicketMessages.createdAt)

  return {
    ticket: {
      id: ticket.id,
      ticketNumber: ticket.ticketNumber,
      subject: ticket.subject,
      description: ticket.description,
      status: ticket.status,
      createdAt: ticket.createdAt.toISOString(),
      updatedAt: ticket.updatedAt.toISOString(),
      resolvedAt: ticket.resolvedAt?.toISOString() ?? null,
      closedAt: ticket.closedAt?.toISOString() ?? null,
    },
    school: school ?? null,
    submittedBy: creator ?? null,
    attachment: attachment ?? null,
    history: history.map((row) => ({
      id: row.id,
      action: row.action,
      actorRole: row.actorRole,
      previousValue: row.previousValue,
      newValue: row.newValue,
      createdAt: row.createdAt.toISOString(),
    })),
    messages: messageRows.map((row) => ({
      id: row.id,
      senderRole: row.senderRole,
      message: row.message,
      visibility: row.visibility,
      createdAt: row.createdAt.toISOString(),
    })),
  }
}

export async function listTicketsForPlatform(query: z.infer<typeof platformListTicketsQuerySchema>) {
  const parsed = platformListTicketsQuerySchema.parse(query)
  const filters = []
  if (parsed.status) {
    filters.push(eq(supportTickets.status, parsed.status))
  }
  if (parsed.schoolId) {
    filters.push(eq(supportTickets.schoolId, parsed.schoolId))
  }
  if (parsed.createdFrom) {
    filters.push(gte(supportTickets.createdAt, new Date(`${parsed.createdFrom}T00:00:00.000Z`)))
  }
  if (parsed.createdTo) {
    filters.push(lte(supportTickets.createdAt, new Date(`${parsed.createdTo}T23:59:59.999Z`)))
  }
  if (parsed.q?.trim()) {
    const pattern = `%${parsed.q.trim()}%`
    filters.push(
      or(
        ilike(supportTickets.ticketNumber, pattern),
        ilike(supportTickets.subject, pattern),
        ilike(schools.name, pattern),
        ilike(schools.schoolCode, pattern),
      )!,
    )
  }
  const where = filters.length ? and(...filters) : undefined
  const db = getDb()
  const base = db
    .select({
      ...ticketListSelect(),
      schoolName: schools.name,
      schoolCode: schools.schoolCode,
      creatorName: schoolAdminAccounts.fullName,
      creatorEmail: schoolAdminAccounts.email,
    })
    .from(supportTickets)
    .innerJoin(schools, eq(schools.id, supportTickets.schoolId))
    .innerJoin(schoolAdminAccounts, eq(schoolAdminAccounts.id, supportTickets.createdByAdminId))

  const countFrom = db
    .select({ total: count() })
    .from(supportTickets)
    .innerJoin(schools, eq(schools.id, supportTickets.schoolId))
    .innerJoin(schoolAdminAccounts, eq(schoolAdminAccounts.id, supportTickets.createdByAdminId))
  const countRows = where ? await countFrom.where(where) : await countFrom
  const total = Number(countRows[0]?.total ?? 0)
  const offset = (parsed.page - 1) * parsed.pageSize
  const rows = await base.where(where).orderBy(desc(supportTickets.createdAt)).limit(parsed.pageSize).offset(offset)

  const statusCounts: Record<SupportTicketStatus, number> = {
    open: 0,
    in_progress: 0,
    waiting_for_school: 0,
    resolved: 0,
    closed: 0,
  }
  const statusRows = await db
    .select({ status: supportTickets.status, total: count() })
    .from(supportTickets)
    .groupBy(supportTickets.status)
  for (const row of statusRows) {
    statusCounts[row.status as SupportTicketStatus] = Number(row.total)
  }

  return {
    tickets: rows.map((row) => ({
      id: row.id,
      ticketNumber: row.ticketNumber,
      schoolId: row.schoolId,
      schoolName: row.schoolName,
      schoolCode: row.schoolCode,
      subject: row.subject,
      status: row.status,
      submittedByName: row.creatorName,
      submittedByEmail: row.creatorEmail,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    })),
    statusCounts,
    pagination: {
      page: parsed.page,
      pageSize: parsed.pageSize,
      total: Number(total),
      totalPages: Math.max(1, Math.ceil(Number(total) / parsed.pageSize)),
    },
  }
}

export async function updateTicketStatusPlatform(
  platformAdminId: string,
  ticketId: string,
  body: z.infer<typeof updateTicketStatusSchema>,
  meta: RequestMeta,
) {
  const parsed = updateTicketStatusSchema.parse(body)
  const db = getDb()
  const ticket = await loadTicketCore(ticketId)
  if (ticket.status === parsed.status) {
    return getTicketForPlatform(ticketId)
  }
  const now = new Date()
  const patch: Partial<typeof supportTickets.$inferInsert> = {
    status: parsed.status,
    updatedAt: now,
  }
  if (parsed.status === "resolved") {
    patch.resolvedAt = now
  }
  if (parsed.status === "closed") {
    patch.closedAt = now
  }

  await db.transaction(async (tx) => {
    await tx.update(supportTickets).set(patch).where(eq(supportTickets.id, ticketId))
    await tx.insert(supportTicketHistory).values({
      ticketId,
      schoolId: ticket.schoolId,
      actorId: platformAdminId,
      actorRole: "platform_admin",
      action: "status_changed",
      previousValue: ticket.status,
      newValue: parsed.status,
    })
  })

  await insertAudit(db, {
    actorAdminId: platformAdminId,
    action: "support_ticket.status_updated",
    entityType: "support_ticket",
    entityId: ticketId,
    beforeData: { status: ticket.status },
    afterData: { status: parsed.status, ticketNumber: ticket.ticketNumber },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })

  return getTicketForPlatform(ticketId)
}

export async function postSchoolMessage(
  schoolId: string,
  adminId: string,
  ticketId: string,
  body: z.infer<typeof postTicketMessageSchema>,
) {
  const parsed = postTicketMessageSchema.parse({ ...body, visibility: "public" })
  const ticket = await loadTicketCore(ticketId, schoolId)
  await insertTicketMessage(ticket, adminId, "school_admin", parsed.message, "public")
  return getTicketForSchool(schoolId, ticketId)
}

export async function postPlatformMessage(
  platformAdminId: string,
  ticketId: string,
  body: z.infer<typeof postTicketMessageSchema>,
  meta: RequestMeta,
) {
  const parsed = postTicketMessageSchema.parse(body)
  const ticket = await loadTicketCore(ticketId)
  await insertTicketMessage(ticket, platformAdminId, "platform_admin", parsed.message, parsed.visibility)
  if (parsed.visibility === "internal") {
    await insertAudit(getDb(), {
      actorAdminId: platformAdminId,
      action: "support_ticket.internal_note",
      entityType: "support_ticket",
      entityId: ticketId,
      afterData: { visibility: parsed.visibility },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
  }
  return getTicketForPlatform(ticketId)
}

async function insertTicketMessage(
  ticket: typeof supportTickets.$inferSelect,
  senderId: string,
  senderRole: "school_admin" | "platform_admin",
  message: string,
  visibility: "public" | "internal",
) {
  const db = getDb()
  await db.insert(supportTicketMessages).values({
    ticketId: ticket.id,
    schoolId: ticket.schoolId,
    senderId,
    senderRole,
    message,
    visibility,
  })
  await db.update(supportTickets).set({ updatedAt: new Date() }).where(eq(supportTickets.id, ticket.id))
  await db.insert(supportTicketHistory).values({
    ticketId: ticket.id,
    schoolId: ticket.schoolId,
    actorId: senderId,
    actorRole: senderRole,
    action: "message_posted",
    newValue: visibility,
  })
}

export async function presignedAttachmentDownload(
  scope: "school" | "platform",
  ticketId: string,
  schoolId: string | null,
) {
  const ticket = schoolId ? await loadTicketCore(ticketId, schoolId) : await loadTicketCore(ticketId)
  const [attachment] = await getDb()
    .select({
      attachment: supportTicketAttachments,
      upload: storageUploads,
    })
    .from(supportTicketAttachments)
    .innerJoin(storageUploads, eq(storageUploads.id, supportTicketAttachments.storageUploadId))
    .where(eq(supportTicketAttachments.ticketId, ticket.id))
    .limit(1)
  if (!attachment) {
    throw new ApiError(404, "NOT_FOUND", "This ticket has no attachment.")
  }
  if (scope === "school" && schoolId && ticket.schoolId !== schoolId) {
    throw new ApiError(404, "NOT_FOUND", "Ticket not found.")
  }
  if (attachment.upload.status !== "completed") {
    throw new ApiError(409, "INVALID_STATE", "Attachment is not ready.")
  }
  const storage = createStorageProvider(env)
  const presigned = await storage.createPresignedDownloadUrl({
    bucket: env.STORAGE_BUCKET,
    key: attachment.upload.objectKey,
  })
  return {
    url: presigned.url,
    expiresAt: presigned.expiresAt,
    fileName: attachment.attachment.originalFilename,
    mimeType: attachment.attachment.mimeType,
  }
}

export async function listPlatformSchoolFilterOptions() {
  const rows = await getDb()
    .selectDistinct({ id: schools.id, name: schools.name, schoolCode: schools.schoolCode })
    .from(supportTickets)
    .innerJoin(schools, eq(schools.id, supportTickets.schoolId))
    .orderBy(schools.name)
  return rows
}