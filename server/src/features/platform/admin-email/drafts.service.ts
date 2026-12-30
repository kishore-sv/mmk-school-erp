import { and, desc, eq } from "drizzle-orm"
import type { z } from "zod"

import { getDb } from "../../../db"
import { adminEmailAttachments, adminEmailDrafts } from "../../../db/schema"
import { insertAudit } from "../audit/audit.repository"
import { ApiError } from "../errors"
import type { draftUpsertSchema, paginationSchema } from "./admin-email.schemas"
import { assertAttachmentUploadsReady } from "./attachments-upload.service"

async function syncDraftAttachments(
  draftId: string,
  adminId: string,
  uploadIds: string[] | undefined,
  fileNames: Map<string, string>,
) {
  const db = getDb()
  await db.delete(adminEmailAttachments).where(eq(adminEmailAttachments.draftId, draftId))
  if (!uploadIds?.length) {
    return
  }
  const files = await assertAttachmentUploadsReady(adminId, uploadIds)
  for (const file of files) {
    await db.insert(adminEmailAttachments).values({
      draftId,
      storageUploadId: file.uploadId,
      originalFilename: fileNames.get(file.uploadId) ?? file.fileName,
      mimeType: file.mimeType,
      fileSize: file.fileSize,
    })
  }
}

function formatDraft(
  row: typeof adminEmailDrafts.$inferSelect,
  attachmentUploadIds: string[],
) {
  return {
    id: row.id,
    senderId: row.senderId,
    to: row.toAddresses,
    cc: row.ccAddresses,
    bcc: row.bccAddresses,
    replyTo: row.replyTo,
    subject: row.subject,
    htmlBody: row.htmlBody,
    textBody: row.textBody,
    attachmentUploadIds,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function listDrafts(adminId: string, query: z.infer<typeof paginationSchema>) {
  const offset = (query.page - 1) * query.pageSize
  const rows = await getDb()
    .select()
    .from(adminEmailDrafts)
    .where(eq(adminEmailDrafts.createdBy, adminId))
    .orderBy(desc(adminEmailDrafts.updatedAt))
    .limit(query.pageSize)
    .offset(offset)

  const drafts = []
  for (const row of rows) {
    const attachments = await getDb()
      .select({ storageUploadId: adminEmailAttachments.storageUploadId })
      .from(adminEmailAttachments)
      .where(eq(adminEmailAttachments.draftId, row.id))
    drafts.push(
      formatDraft(
        row,
        attachments.map((a) => a.storageUploadId),
      ),
    )
  }
  return { drafts, page: query.page, pageSize: query.pageSize }
}

export async function getDraft(adminId: string, draftId: string) {
  const [row] = await getDb()
    .select()
    .from(adminEmailDrafts)
    .where(and(eq(adminEmailDrafts.id, draftId), eq(adminEmailDrafts.createdBy, adminId)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "Draft not found.")
  }
  const attachments = await getDb()
    .select({ storageUploadId: adminEmailAttachments.storageUploadId })
    .from(adminEmailAttachments)
    .where(eq(adminEmailAttachments.draftId, draftId))
  return formatDraft(
    row,
    attachments.map((a) => a.storageUploadId),
  )
}

export async function createDraft(
  adminId: string,
  input: z.infer<typeof draftUpsertSchema>,
  auditMeta: { ipAddress?: string | null; userAgent?: string | null },
) {
  const [row] = await getDb()
    .insert(adminEmailDrafts)
    .values({
      senderId: input.senderId ?? null,
      toAddresses: input.to ?? [],
      ccAddresses: input.cc ?? [],
      bccAddresses: input.bcc ?? [],
      replyTo: input.replyTo?.trim() || null,
      subject: input.subject?.trim() ?? "",
      htmlBody: input.htmlBody ?? "",
      textBody: input.textBody ?? "",
      createdBy: adminId,
    })
    .returning()
  if (!row) {
    throw new ApiError(500, "INTERNAL", "Could not save draft.")
  }
  const nameMap = new Map<string, string>()
  await syncDraftAttachments(row.id, adminId, input.attachmentUploadIds, nameMap)
  await insertAudit(getDb(), {
    actorAdminId: adminId,
    action: "platform_admin.email.draft_save",
    entityType: "admin_email_draft",
    entityId: row.id,
    ipAddress: auditMeta.ipAddress,
    userAgent: auditMeta.userAgent,
  })
  return getDraft(adminId, row.id)
}

export async function updateDraft(
  adminId: string,
  draftId: string,
  input: z.infer<typeof draftUpsertSchema>,
  auditMeta: { ipAddress?: string | null; userAgent?: string | null },
) {
  const [existing] = await getDb()
    .select()
    .from(adminEmailDrafts)
    .where(and(eq(adminEmailDrafts.id, draftId), eq(adminEmailDrafts.createdBy, adminId)))
    .limit(1)
  if (!existing) {
    throw new ApiError(404, "NOT_FOUND", "Draft not found.")
  }
  const [row] = await getDb()
    .update(adminEmailDrafts)
    .set({
      senderId: input.senderId !== undefined ? input.senderId : existing.senderId,
      toAddresses: input.to ?? existing.toAddresses,
      ccAddresses: input.cc ?? existing.ccAddresses,
      bccAddresses: input.bcc ?? existing.bccAddresses,
      replyTo: input.replyTo !== undefined ? input.replyTo?.trim() || null : existing.replyTo,
      subject: input.subject?.trim() ?? existing.subject,
      htmlBody: input.htmlBody ?? existing.htmlBody,
      textBody: input.textBody ?? existing.textBody,
      updatedAt: new Date(),
    })
    .where(eq(adminEmailDrafts.id, draftId))
    .returning()
  if (!row) {
    throw new ApiError(500, "INTERNAL", "Could not update draft.")
  }
  if (input.attachmentUploadIds) {
    await syncDraftAttachments(draftId, adminId, input.attachmentUploadIds, new Map())
  }
  await insertAudit(getDb(), {
    actorAdminId: adminId,
    action: "platform_admin.email.draft_save",
    entityType: "admin_email_draft",
    entityId: draftId,
    ipAddress: auditMeta.ipAddress,
    userAgent: auditMeta.userAgent,
  })
  return getDraft(adminId, draftId)
}

export async function deleteDraft(adminId: string, draftId: string) {
  const [row] = await getDb()
    .delete(adminEmailDrafts)
    .where(and(eq(adminEmailDrafts.id, draftId), eq(adminEmailDrafts.createdBy, adminId)))
    .returning({ id: adminEmailDrafts.id })
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "Draft not found.")
  }
}