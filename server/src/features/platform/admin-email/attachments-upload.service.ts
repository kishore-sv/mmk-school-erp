import { randomUUID } from "node:crypto"

import { and, eq } from "drizzle-orm"
import type { z } from "zod"

import { env } from "../../../config"
import { getDb } from "../../../db"
import { storageUploads } from "../../../db/schema"
import { createStorageProvider } from "../../../storage"
import { ApiError } from "../errors"
import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  MAX_EMAIL_ATTACHMENT_BYTES,
  MAX_TOTAL_ATTACHMENT_BYTES,
} from "./admin-email.constants"
import type { attachmentUploadCompleteSchema, attachmentUploadIntentSchema } from "./admin-email.schemas"

function safeBaseName(fileName: string): string {
  return fileName.replace(/[^\w.\-()+\s]/g, "_").slice(0, 200)
}

export async function initiateAdminEmailAttachmentUpload(
  adminId: string,
  input: z.infer<typeof attachmentUploadIntentSchema>,
) {
  if (!ALLOWED_ATTACHMENT_MIME_TYPES.has(input.contentType)) {
    throw new ApiError(400, "VALIDATION_ERROR", "This file type is not supported.")
  }
  if (input.contentLength > MAX_EMAIL_ATTACHMENT_BYTES) {
    throw new ApiError(400, "VALIDATION_ERROR", "This file exceeds the maximum attachment size.")
  }

  const uploadId = randomUUID()
  const objectKey = `platform/admin-email/${adminId}/${uploadId}`
  const storage = createStorageProvider(env)
  const presigned = await storage.createPresignedUploadUrl(
    { bucket: env.STORAGE_BUCKET, key: objectKey },
    { contentType: input.contentType, contentLength: input.contentLength },
  )

  await getDb().insert(storageUploads).values({
    id: uploadId,
    schoolId: null,
    tenantId: null,
    purpose: "admin_email_attachment",
    objectKey,
    contentType: input.contentType,
    contentLength: input.contentLength,
    status: "pending",
    multipartUploadId: null,
    actorKind: "platform_admin",
    actorId: adminId,
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
  })

  return {
    uploadId,
    uploadUrl: presigned.url,
    headers: presigned.headers,
    expiresAt: presigned.expiresAt,
    fileName: safeBaseName(input.fileName),
  }
}

export async function completeAdminEmailAttachmentUpload(
  adminId: string,
  body: z.infer<typeof attachmentUploadCompleteSchema>,
) {
  const [row] = await getDb()
    .select()
    .from(storageUploads)
    .where(eq(storageUploads.id, body.uploadId))
    .limit(1)
  if (!row || row.purpose !== "admin_email_attachment" || row.status !== "pending") {
    throw new ApiError(404, "NOT_FOUND", "Upload not found.")
  }
  if (row.actorId !== adminId) {
    throw new ApiError(403, "FORBIDDEN", "This upload belongs to another user.")
  }

  const storage = createStorageProvider(env)
  const head = await storage.getObjectMetadata({ bucket: env.STORAGE_BUCKET, key: row.objectKey })
  if (!head.size || head.size > row.contentLength || head.size > MAX_EMAIL_ATTACHMENT_BYTES) {
    throw new ApiError(400, "VALIDATION_ERROR", "The uploaded file could not be verified.")
  }

  await getDb()
    .update(storageUploads)
    .set({ status: "completed", completedAt: new Date(), contentLength: head.size })
    .where(eq(storageUploads.id, body.uploadId))

  return {
    uploadId: body.uploadId,
    fileName: safeBaseName(body.fileName),
    mimeType: row.contentType,
    fileSize: head.size,
  }
}

export async function assertAttachmentUploadsReady(
  adminId: string,
  uploadIds: string[],
): Promise<Array<{ uploadId: string; fileName: string; mimeType: string; fileSize: number }>> {
  if (uploadIds.length === 0) {
    return []
  }
  let total = 0
  const result: Array<{ uploadId: string; fileName: string; mimeType: string; fileSize: number }> = []
  for (const uploadId of uploadIds) {
    const [row] = await getDb()
      .select()
      .from(storageUploads)
      .where(and(eq(storageUploads.id, uploadId), eq(storageUploads.purpose, "admin_email_attachment")))
      .limit(1)
    if (!row || row.status !== "completed") {
      throw new ApiError(400, "VALIDATION_ERROR", "One or more attachments are not ready.")
    }
    if (row.actorId !== adminId) {
      throw new ApiError(403, "FORBIDDEN", "One or more attachments belong to another user.")
    }
    total += row.contentLength
    result.push({
      uploadId,
      fileName: row.objectKey.split("/").pop() ?? "attachment",
      mimeType: row.contentType,
      fileSize: row.contentLength,
    })
  }
  if (total > MAX_TOTAL_ATTACHMENT_BYTES) {
    throw new ApiError(400, "VALIDATION_ERROR", "Total attachment size exceeds the limit.")
  }
  return result
}

export async function createPresignedDownloadForUpload(uploadId: string, adminId: string) {
  const [row] = await getDb()
    .select()
    .from(storageUploads)
    .where(
      and(
        eq(storageUploads.id, uploadId),
        eq(storageUploads.purpose, "admin_email_attachment"),
        eq(storageUploads.status, "completed"),
      ),
    )
    .limit(1)
  if (!row || row.actorId !== adminId) {
    throw new ApiError(404, "NOT_FOUND", "Attachment not found.")
  }
  const storage = createStorageProvider(env)
  const presigned = await storage.createPresignedDownloadUrl({
    bucket: env.STORAGE_BUCKET,
    key: row.objectKey,
  })
  return { url: presigned.url, expiresAt: presigned.expiresAt }
}