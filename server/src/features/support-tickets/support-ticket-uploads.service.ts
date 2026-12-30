import { randomUUID } from "node:crypto"

import { and, eq } from "drizzle-orm"
import { z } from "zod"

import { env } from "../../config"
import { getDb } from "../../db"
import { schools, storageUploads } from "../../db/schema"
import type { ResolvedSchool } from "../../middleware/tenant-host"
import { createStorageProvider } from "../../storage"
import { ApiError } from "../platform/errors"
import {
  MAX_ATTACHMENT_BYTES,
  supportTicketUploadCompleteSchema,
  supportTicketUploadIntentSchema,
} from "./support-tickets.schemas"

const MIME_EXT: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "text/plain": "txt",
}

function magicOk(contentType: string, bytes: Uint8Array): boolean {
  if (contentType === "application/pdf") {
    return bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46
  }
  if (contentType === "image/jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  }
  if (contentType === "image/png") {
    return bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
  }
  if (contentType === "image/webp") {
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    )
  }
  if (contentType === "text/plain") {
    return true
  }
  return false
}

function safeBaseName(fileName: string): string {
  return fileName.replace(/[^\w.\-()+\s]/g, "_").slice(0, 200)
}

async function schoolRow(schoolId: string) {
  const [row] = await getDb().select().from(schools).where(eq(schools.id, schoolId)).limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "School not found.")
  }
  return row
}

export async function initiateSupportTicketUpload(
  school: ResolvedSchool,
  actorId: string,
  input: z.infer<typeof supportTicketUploadIntentSchema>,
) {
  const schoolData = await schoolRow(school.id)
  const uploadId = randomUUID()
  const ext = MIME_EXT[input.contentType]
  if (!ext) {
    throw new ApiError(400, "VALIDATION_ERROR", "This file type is not supported.")
  }
  const objectKey = `tenants/${schoolData.tenantId}/schools/${school.id}/support/tickets/${uploadId}.${ext}`
  const storage = createStorageProvider(env)
  const presigned = await storage.createPresignedUploadUrl(
    { bucket: env.STORAGE_BUCKET, key: objectKey },
    { contentType: input.contentType, contentLength: input.contentLength },
  )

  await getDb().insert(storageUploads).values({
    id: uploadId,
    schoolId: school.id,
    tenantId: schoolData.tenantId,
    purpose: "support_ticket_attachment",
    objectKey,
    contentType: input.contentType,
    contentLength: input.contentLength,
    status: "pending",
    multipartUploadId: null,
    actorKind: "school_admin",
    actorId,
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

export async function completeSupportTicketUpload(
  school: ResolvedSchool,
  actorId: string,
  body: z.infer<typeof supportTicketUploadCompleteSchema>,
) {
  const [row] = await getDb()
    .select()
    .from(storageUploads)
    .where(and(eq(storageUploads.id, body.uploadId), eq(storageUploads.schoolId, school.id)))
    .limit(1)
  if (!row || row.purpose !== "support_ticket_attachment" || row.status !== "pending") {
    throw new ApiError(404, "NOT_FOUND", "Upload not found.")
  }
  if (row.actorId !== actorId) {
    throw new ApiError(403, "FORBIDDEN", "This upload belongs to another user.")
  }
  if (row.expiresAt && row.expiresAt < new Date()) {
    throw new ApiError(409, "INVALID_STATE", "This upload has expired.")
  }

  const storage = createStorageProvider(env)
  const head = await storage.getObjectMetadata({ bucket: env.STORAGE_BUCKET, key: row.objectKey })
  if (!head.size || head.size > row.contentLength || head.size > MAX_ATTACHMENT_BYTES) {
    throw new ApiError(400, "VALIDATION_ERROR", "The uploaded file could not be verified.")
  }

  const bytes = await storage.downloadObject({ bucket: env.STORAGE_BUCKET, key: row.objectKey })
  const prefix = bytes.subarray(0, Math.min(bytes.length, 32))
  if (!magicOk(row.contentType, prefix)) {
    throw new ApiError(400, "VALIDATION_ERROR", "File content does not match the declared type.")
  }

  await getDb()
    .update(storageUploads)
    .set({ status: "completed", completedAt: new Date(), contentLength: head.size })
    .where(eq(storageUploads.id, body.uploadId))

  return {
    uploadId: body.uploadId,
    fileName: safeBaseName(body.fileName),
    mimeType: row.contentType,
    fileSize: String(head.size),
  }
}

export async function assertCompletedUploadForSchool(
  schoolId: string,
  actorId: string,
  uploadId: string,
): Promise<{ uploadId: string; mimeType: string; fileSize: string; fileName: string }> {
  const [row] = await getDb()
    .select()
    .from(storageUploads)
    .where(and(eq(storageUploads.id, uploadId), eq(storageUploads.schoolId, schoolId)))
    .limit(1)
  if (!row || row.purpose !== "support_ticket_attachment" || row.status !== "completed") {
    throw new ApiError(400, "VALIDATION_ERROR", "Attachment upload is not ready.")
  }
  if (row.actorId !== actorId) {
    throw new ApiError(403, "FORBIDDEN", "This upload belongs to another user.")
  }
  return {
    uploadId,
    mimeType: row.contentType,
    fileSize: String(row.contentLength),
    fileName: "attachment",
  }
}