import { randomUUID } from "node:crypto"

import { and, eq, isNull } from "drizzle-orm"
import { z } from "zod"

import { env } from "../../config"
import { getDb } from "../../db"
import { homeworkAttachments, sectionHomework, storageUploads } from "../../db/schema"
import type { ResolvedSchool } from "../../middleware/tenant-host"
import { createStorageProvider } from "../../storage"
import { ApiError } from "../platform/errors"
import type { homeworkAttachmentIntentSchema } from "./homework.schemas"

const EXT: Record<string, string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
}

async function homeworkForSchool(schoolId: string, homeworkId: string) {
  const [row] = await getDb()
    .select()
    .from(sectionHomework)
    .where(and(eq(sectionHomework.schoolId, schoolId), eq(sectionHomework.id, homeworkId)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "Homework was not found.")
  }
  if (row.status === "archived") {
    throw new ApiError(409, "INVALID_STATE", "Attachments cannot be changed on archived homework.")
  }
  return row
}

export async function createHomeworkAttachmentIntent(
  school: ResolvedSchool,
  homeworkId: string,
  actor: { kind: "school_admin" | "staff"; id: string },
  input: z.infer<typeof homeworkAttachmentIntentSchema>,
) {
  const homework = await homeworkForSchool(school.id, homeworkId)
  const uploadId = randomUUID()
  const ext = EXT[input.contentType]
  if (!ext) {
    throw new ApiError(400, "VALIDATION_ERROR", "This file type is not supported.")
  }
  const objectKey = `tenants/${school.tenantId}/schools/${school.id}/homework/${homeworkId}/${uploadId}.${ext}`
  const storage = createStorageProvider(env)
  const presigned = await storage.createPresignedUploadUrl(
    { bucket: env.STORAGE_BUCKET, key: objectKey },
    { contentType: input.contentType, contentLength: input.contentLength },
  )
  const db = getDb()
  await db.insert(storageUploads).values({
    id: uploadId,
    schoolId: school.id,
    tenantId: school.tenantId,
    purpose: "homework_attachment",
    objectKey,
    contentType: input.contentType,
    contentLength: input.contentLength,
    status: "pending",
    actorKind: actor.kind === "school_admin" ? "school_admin" : ("portal_teacher" as const),
    actorId: actor.id,
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
  })
  return { uploadId, presigned, displayName: input.displayName }
}

export async function completeHomeworkAttachment(
  school: ResolvedSchool,
  homeworkId: string,
  uploadId: string,
  displayName: string,
  actor: { kind: "school_admin" | "staff"; id: string },
) {
  await homeworkForSchool(school.id, homeworkId)
  const db = getDb()
  const [upload] = await db.select().from(storageUploads).where(eq(storageUploads.id, uploadId)).limit(1)
  if (!upload || upload.purpose !== "homework_attachment" || upload.status !== "pending") {
    throw new ApiError(409, "INVALID_STATE", "This upload is not available for completion.")
  }
  if (upload.schoolId !== school.id || !upload.objectKey.includes(homeworkId)) {
    throw new ApiError(403, "FORBIDDEN", "This upload does not belong to the homework item.")
  }

  const storage = createStorageProvider(env)
  const metadata = await storage.getObjectMetadata({ bucket: env.STORAGE_BUCKET, key: upload.objectKey })
  if (!metadata.size || metadata.size > upload.contentLength || metadata.size > 8_000_000) {
    throw new ApiError(400, "VALIDATION_ERROR", "The uploaded file could not be verified.")
  }

  await db
    .update(storageUploads)
    .set({ status: "completed", completedAt: new Date() })
    .where(eq(storageUploads.id, uploadId))

  const [attachment] = await db
    .insert(homeworkAttachments)
    .values({
      homeworkId,
      schoolId: school.id,
      storageUploadId: uploadId,
      displayName,
    })
    .returning()
  if (!attachment) {
    throw new ApiError(500, "INTERNAL_ERROR", "Attachment could not be linked.")
  }
  return { attachmentId: attachment.id, displayName: attachment.displayName }
}

export async function presignedHomeworkAttachmentDownload(school: ResolvedSchool, homeworkId: string, attachmentId: string) {
  const db = getDb()
  const [row] = await db
    .select({
      attachment: homeworkAttachments,
      upload: storageUploads,
      homework: sectionHomework,
    })
    .from(homeworkAttachments)
    .innerJoin(storageUploads, eq(storageUploads.id, homeworkAttachments.storageUploadId))
    .innerJoin(sectionHomework, eq(sectionHomework.id, homeworkAttachments.homeworkId))
    .where(
      and(
        eq(homeworkAttachments.schoolId, school.id),
        eq(homeworkAttachments.homeworkId, homeworkId),
        eq(homeworkAttachments.id, attachmentId),
        isNull(homeworkAttachments.removedAt),
      ),
    )
    .limit(1)
  if (!row || row.homework.schoolId !== school.id) {
    throw new ApiError(404, "NOT_FOUND", "Attachment was not found.")
  }
  if (row.homework.status !== "published") {
    throw new ApiError(403, "FORBIDDEN", "This attachment is not available.")
  }
  const storage = createStorageProvider(env)
  const presigned = await storage.createPresignedDownloadUrl({
    bucket: env.STORAGE_BUCKET,
    key: row.upload.objectKey,
  })
  return { url: presigned.url, expiresAt: presigned.expiresAt }
}