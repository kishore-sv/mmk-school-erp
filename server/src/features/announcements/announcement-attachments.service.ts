import { randomUUID } from "node:crypto"

import { and, eq, inArray, isNull, sql } from "drizzle-orm"
import { z } from "zod"

import { env } from "../../config"
import { getDb } from "../../db"
import { announcementAttachments, announcementRecipients, announcements, storageUploads } from "../../db/schema"
import type { RecipientKind } from "../realtime/recipient"
import { createStorageProvider } from "../../storage"
import { ApiError } from "../platform/errors"
import { insertAudit } from "../platform/audit/audit.repository"
import { insertSchoolAudit } from "../school/audit"
import { attachmentIntentSchema } from "./announcement-schemas"
import { toAttachmentDto } from "./announcement-dto"

const EXT: Record<string, string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
}

type Actor =
  | { kind: "platform_admin"; id: string }
  | { kind: "school_admin"; id: string; schoolId: string; tenantId: string }

export async function createAttachmentUploadIntent(
  announcementId: string,
  actor: Actor,
  input: z.infer<typeof attachmentIntentSchema>,
) {
  const db = getDb()
  const [announcement] = await db.select().from(announcements).where(eq(announcements.id, announcementId)).limit(1)
  if (!announcement) {
    throw new ApiError(404, "NOT_FOUND", "The announcement was not found.")
  }
  if (announcement.status !== "draft" && announcement.status !== "scheduled") {
    throw new ApiError(400, "INVALID_STATE", "Attachments can only be changed on drafts.")
  }

  let schoolId: string | null = announcement.schoolId
  let tenantId: string | null = announcement.tenantId
  if (actor.kind === "school_admin") {
    if (announcement.scope !== "school" || announcement.schoolId !== actor.schoolId) {
      throw new ApiError(403, "FORBIDDEN", "You do not have access to this announcement.")
    }
    schoolId = actor.schoolId
    tenantId = actor.tenantId
  } else if (announcement.scope !== "platform") {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this announcement.")
  }

  const uploadId = randomUUID()
  const ext = EXT[input.contentType]
  const objectKey =
    schoolId && tenantId
      ? `tenants/${tenantId}/schools/${schoolId}/announcements/${announcementId}/${uploadId}.${ext}`
      : `platform/announcements/${announcementId}/${uploadId}.${ext}`

  const storage = createStorageProvider(env)
  const presigned = await storage.createPresignedUploadUrl(
    { bucket: env.STORAGE_BUCKET, key: objectKey },
    { contentType: input.contentType, contentLength: input.contentLength },
  )

  await db.insert(storageUploads).values({
    id: uploadId,
    schoolId,
    tenantId,
    purpose: "announcement_attachment",
    objectKey,
    contentType: input.contentType,
    contentLength: input.contentLength,
    status: "pending",
    actorKind: actor.kind,
    actorId: actor.id,
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
  })

  return { uploadId, presigned, displayName: input.displayName }
}

export async function completeAnnouncementAttachmentUpload(
  announcementId: string,
  uploadId: string,
  actor: Actor,
) {
  const db = getDb()
  const [announcement] = await db.select().from(announcements).where(eq(announcements.id, announcementId)).limit(1)
  if (!announcement) {
    throw new ApiError(404, "NOT_FOUND", "The announcement was not found.")
  }
  if (announcement.status !== "draft" && announcement.status !== "scheduled") {
    throw new ApiError(400, "INVALID_STATE", "Attachments can only be changed on drafts.")
  }
  if (actor.kind === "school_admin") {
    if (announcement.scope !== "school" || announcement.schoolId !== actor.schoolId) {
      throw new ApiError(403, "FORBIDDEN", "You do not have access to this announcement.")
    }
  } else if (announcement.scope !== "platform") {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this announcement.")
  }

  const [upload] = await db.select().from(storageUploads).where(eq(storageUploads.id, uploadId)).limit(1)
  if (!upload || upload.purpose !== "announcement_attachment" || upload.status !== "pending") {
    throw new ApiError(409, "INVALID_STATE", "This upload is not available for completion.")
  }
  if (!upload.objectKey.includes(announcementId)) {
    throw new ApiError(403, "FORBIDDEN", "This upload does not belong to the announcement.")
  }
  if (actor.kind === "school_admin" && upload.schoolId !== actor.schoolId) {
    throw new ApiError(403, "FORBIDDEN", "This upload does not belong to your school.")
  }

  const storage = createStorageProvider(env)
  const metadata = await storage.getObjectMetadata({ bucket: env.STORAGE_BUCKET, key: upload.objectKey })
  if (!metadata.size || metadata.size > upload.contentLength || metadata.size > 15_000_000) {
    throw new ApiError(400, "FILE_TOO_LARGE", "The uploaded file does not match the declared size.")
  }

  await db
    .update(storageUploads)
    .set({ status: "completed", completedAt: new Date() })
    .where(eq(storageUploads.id, upload.id))
  return { uploadId: upload.id, status: "completed" as const }
}

export async function listAttachmentsForAnnouncement(announcementId: string) {
  const db = getDb()
  const rows = await db
    .select({ attachment: announcementAttachments, upload: storageUploads })
    .from(announcementAttachments)
    .innerJoin(storageUploads, eq(announcementAttachments.storageUploadId, storageUploads.id))
    .where(and(eq(announcementAttachments.announcementId, announcementId), isNull(announcementAttachments.removedAt)))
    .orderBy(announcementAttachments.sortOrder)
  return rows.map((row) => toAttachmentDto(row.attachment, row.upload))
}

export async function attachmentCountsForAnnouncements(announcementIds: string[]) {
  if (announcementIds.length === 0) {
    return new Map<string, number>()
  }
  const db = getDb()
  const rows = await db
    .select({
      announcementId: announcementAttachments.announcementId,
      count: sql<number>`count(*)::int`,
    })
    .from(announcementAttachments)
    .where(and(inArray(announcementAttachments.announcementId, announcementIds), isNull(announcementAttachments.removedAt)))
    .groupBy(announcementAttachments.announcementId)
  return new Map(rows.map((row) => [row.announcementId, Number(row.count)]))
}

async function assertUploadOwned(announcement: typeof announcements.$inferSelect, uploadId: string, actor: Actor) {
  const db = getDb()
  const [upload] = await db.select().from(storageUploads).where(eq(storageUploads.id, uploadId)).limit(1)
  if (!upload || upload.purpose !== "announcement_attachment" || upload.status !== "completed") {
    throw new ApiError(400, "VALIDATION_ERROR", "Complete the file upload before attaching it.")
  }
  if (actor.kind === "school_admin") {
    if (upload.schoolId !== actor.schoolId) {
      throw new ApiError(403, "FORBIDDEN", "This upload does not belong to your school.")
    }
  }
  if (!upload.objectKey.includes(announcement.id)) {
    throw new ApiError(403, "FORBIDDEN", "This upload does not belong to the announcement.")
  }
  return upload
}

export async function attachCompletedUpload(
  announcementId: string,
  actor: Actor,
  uploadId: string,
  displayName: string,
  audit?: { ipAddress?: string; userAgent?: string; correlationId?: string },
) {
  const db = getDb()
  const [announcement] = await db.select().from(announcements).where(eq(announcements.id, announcementId)).limit(1)
  if (!announcement) {
    throw new ApiError(404, "NOT_FOUND", "The announcement was not found.")
  }
  if (actor.kind === "school_admin" && (announcement.scope !== "school" || announcement.schoolId !== actor.schoolId)) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this announcement.")
  }
  if (actor.kind === "platform_admin" && announcement.scope !== "platform") {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this announcement.")
  }

  const upload = await assertUploadOwned(announcement, uploadId, actor)
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(announcementAttachments)
    .where(and(eq(announcementAttachments.announcementId, announcementId), isNull(announcementAttachments.removedAt)))
  if (Number(count) >= 10) {
    throw new ApiError(400, "VALIDATION_ERROR", "An announcement can have at most 10 attachments.")
  }

  const [row] = await db
    .insert(announcementAttachments)
    .values({
      announcementId,
      storageUploadId: upload.id,
      displayName,
      sortOrder: Number(count),
    })
    .returning()

  if (actor.kind === "school_admin") {
    await insertSchoolAudit(db, {
      schoolId: actor.schoolId,
      actorAdminId: actor.id,
      action: "announcement.attachment.add",
      entityType: "announcement",
      entityId: announcementId,
      afterData: { attachmentId: row?.id, displayName },
      ...audit,
    })
  } else {
    await insertAudit(db, {
      actorAdminId: actor.id,
      action: "announcement.attachment.add",
      entityType: "announcement",
      entityId: announcementId,
      afterData: { attachmentId: row?.id, displayName },
      ...audit,
    })
  }

  return toAttachmentDto(row!, upload)
}

export async function removeAttachment(
  announcementId: string,
  attachmentId: string,
  actor: Actor,
  audit?: { ipAddress?: string; userAgent?: string; correlationId?: string },
) {
  const db = getDb()
  const [announcement] = await db.select().from(announcements).where(eq(announcements.id, announcementId)).limit(1)
  if (!announcement) {
    throw new ApiError(404, "NOT_FOUND", "The announcement was not found.")
  }
  if (actor.kind === "school_admin" && (announcement.scope !== "school" || announcement.schoolId !== actor.schoolId)) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this announcement.")
  }
  const [updated] = await db
    .update(announcementAttachments)
    .set({ removedAt: new Date() })
    .where(
      and(
        eq(announcementAttachments.id, attachmentId),
        eq(announcementAttachments.announcementId, announcementId),
        isNull(announcementAttachments.removedAt),
      ),
    )
    .returning()
  if (!updated) {
    throw new ApiError(404, "NOT_FOUND", "The attachment was not found.")
  }
  if (actor.kind === "school_admin") {
    await insertSchoolAudit(db, {
      schoolId: actor.schoolId,
      actorAdminId: actor.id,
      action: "announcement.attachment.remove",
      entityType: "announcement",
      entityId: announcementId,
      afterData: { attachmentId },
      ...audit,
    })
  }
  return { id: attachmentId, removed: true }
}

export async function presignedDownloadForRecipient(
  attachmentId: string,
  kind: RecipientKind,
  recipientId: string,
  schoolId: string,
) {
  const db = getDb()
  const [row] = await db
    .select({ attachment: announcementAttachments, upload: storageUploads, announcement: announcements })
    .from(announcementAttachments)
    .innerJoin(storageUploads, eq(announcementAttachments.storageUploadId, storageUploads.id))
    .innerJoin(announcements, eq(announcementAttachments.announcementId, announcements.id))
    .where(and(eq(announcementAttachments.id, attachmentId), isNull(announcementAttachments.removedAt)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The attachment was not found.")
  }

  const [recipient] = await db
    .select({ id: announcementRecipients.id })
    .from(announcementRecipients)
    .where(
      and(
        eq(announcementRecipients.announcementId, row.announcement.id),
        eq(announcementRecipients.recipientKind, kind),
        eq(announcementRecipients.recipientId, recipientId),
        eq(announcementRecipients.schoolId, schoolId),
      ),
    )
    .limit(1)
  if (!recipient && row.announcement.scope === "school" && row.announcement.schoolId !== schoolId) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this attachment.")
  }
  if (!recipient) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this attachment.")
  }

  const storage = createStorageProvider(env)
  const url = await storage.createPresignedDownloadUrl(
    { bucket: env.STORAGE_BUCKET, key: row.upload.objectKey },
    { expiresInSeconds: 300 },
  )
  return { url, expiresInSeconds: 300, displayName: row.attachment.displayName }
}