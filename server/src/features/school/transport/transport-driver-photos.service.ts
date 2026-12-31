import { randomUUID } from "node:crypto"

import { and, eq } from "drizzle-orm"
import { z } from "zod"

import { env } from "../../../config"
import { getDb } from "../../../db"
import { schools, storageUploads } from "../../../db/schema"
import { createStorageProvider } from "../../../storage"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"

const MIME = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
} as const

const LIMIT = 2_000_000
const MULTIPART_THRESHOLD = 5_000_000

export const transportDriverPhotoIntentSchema = z.object({
  contentType: z.enum(["image/png", "image/jpeg", "image/webp"]),
  contentLength: z.number().int().positive().max(LIMIT),
})

function magicOk(contentType: string, bytes: Uint8Array): boolean {
  if (contentType === "image/png") {
    return bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
  }
  if (contentType === "image/jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  }
  const text = new TextDecoder().decode(bytes.subarray(0, 12))
  return text.startsWith("RIFF") && text.includes("WEBP")
}

async function loadSchool(schoolId: string) {
  const [school] = await getDb().select().from(schools).where(eq(schools.id, schoolId)).limit(1)
  if (!school) {
    throw new ApiError(404, "NOT_FOUND", "The school was not found.")
  }
  return school
}

async function ownedUpload(schoolId: string, uploadId: string) {
  const [row] = await getDb()
    .select()
    .from(storageUploads)
    .where(and(eq(storageUploads.id, uploadId), eq(storageUploads.schoolId, schoolId)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The upload was not found.")
  }
  if (row.purpose !== "transport_driver_photo") {
    throw new ApiError(403, "FORBIDDEN", "The upload is not a transport driver photo.")
  }
  if (row.expiresAt.getTime() <= Date.now() && row.status === "pending") {
    throw new ApiError(400, "UPLOAD_EXPIRED", "The upload URL has expired.")
  }
  return row
}

export async function initiateTransportDriverPhotoUpload(
  schoolId: string,
  adminId: string,
  input: z.infer<typeof transportDriverPhotoIntentSchema>,
) {
  const school = await loadSchool(schoolId)
  const id = randomUUID()
  const ext = MIME[input.contentType]
  const objectKey = `tenants/${school.tenantId}/schools/${school.id}/transport/drivers/${id}.${ext}`
  const storage = createStorageProvider(env)
  const multipart = input.contentLength >= MULTIPART_THRESHOLD
  const upload = multipart
    ? await storage.createMultipartUpload({ bucket: env.STORAGE_BUCKET, key: objectKey }, {
        contentType: input.contentType,
        contentLength: input.contentLength,
      })
    : null
  const presigned = multipart
    ? null
    : await storage.createPresignedUploadUrl(
        { bucket: env.STORAGE_BUCKET, key: objectKey },
        { contentType: input.contentType, contentLength: input.contentLength },
      )
  await getDb().insert(storageUploads).values({
    id,
    schoolId: school.id,
    tenantId: school.tenantId,
    purpose: "transport_driver_photo",
    objectKey,
    contentType: input.contentType,
    contentLength: input.contentLength,
    status: "pending",
    multipartUploadId: upload?.uploadId ?? null,
    actorKind: "school_admin",
    actorId: adminId,
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
  })
  return {
    uploadId: id,
    multipart: Boolean(upload),
    objectKey,
    presigned,
    partSize: multipart ? 5_000_000 : null,
  }
}

export async function completeTransportDriverPhotoUpload(
  schoolId: string,
  uploadId: string,
  adminId: string,
  parts: Array<{ partNumber: number; eTag: string }> | undefined,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const row = await ownedUpload(schoolId, uploadId)
  if (row.status !== "pending") {
    throw new ApiError(409, "INVALID_STATE", "This upload is already finished.")
  }
  const storage = createStorageProvider(env)
  if (row.multipartUploadId) {
    if (!parts?.length) {
      throw new ApiError(400, "VALIDATION_ERROR", "Multipart completion requires the uploaded parts.")
    }
    await storage.completeMultipartUpload(
      { bucket: env.STORAGE_BUCKET, key: row.objectKey, uploadId: row.multipartUploadId },
      parts,
    )
  }
  const metadata = await storage.getObjectMetadata({ bucket: env.STORAGE_BUCKET, key: row.objectKey })
  if (!metadata.size || metadata.size > row.contentLength || metadata.size > LIMIT) {
    throw new ApiError(400, "FILE_TOO_LARGE", "The uploaded file does not match the declared size.")
  }
  const prefix = await storage.downloadObject({ bucket: env.STORAGE_BUCKET, key: row.objectKey })
  if (!magicOk(row.contentType, prefix)) {
    await storage.deleteObject({ bucket: env.STORAGE_BUCKET, key: row.objectKey })
    await getDb().update(storageUploads).set({ status: "failed" }).where(eq(storageUploads.id, row.id))
    throw new ApiError(400, "FILE_TYPE_NOT_ALLOWED", "The file contents do not match an allowed image type.")
  }
  await getDb()
    .update(storageUploads)
    .set({ status: "completed", completedAt: new Date() })
    .where(eq(storageUploads.id, row.id))
  await insertSchoolAudit(getDb(), {
    schoolId,
    actorAdminId: adminId,
    action: "school.transport_driver_photo_upload_completed",
    entityType: "storage_upload",
    entityId: row.id,
    afterData: { objectKey: row.objectKey },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return { objectKey: row.objectKey, uploadId: row.id }
}

export async function verifyTransportDriverPhotoUpload(schoolId: string, uploadId: string) {
  const row = await ownedUpload(schoolId, uploadId)
  if (row.status !== "completed") {
    throw new ApiError(400, "UPLOAD_INCOMPLETE", "Complete the photo upload before saving the route.")
  }
  return row.objectKey
}

export async function transportDriverPhotoPartUrl(schoolId: string, uploadId: string, partNumber: number) {
  const row = await ownedUpload(schoolId, uploadId)
  if (!row.multipartUploadId || row.status !== "pending") {
    throw new ApiError(409, "INVALID_STATE", "This upload is not a multipart upload.")
  }
  const storage = createStorageProvider(env)
  const presigned = await storage.createMultipartPartUrl(
    { bucket: env.STORAGE_BUCKET, key: row.objectKey, uploadId: row.multipartUploadId },
    partNumber,
  )
  return { presigned }
}

export async function abortTransportDriverPhotoUpload(schoolId: string, uploadId: string) {
  const row = await ownedUpload(schoolId, uploadId)
  if (row.multipartUploadId && row.status === "pending") {
    const storage = createStorageProvider(env)
    await storage.abortMultipartUpload({
      bucket: env.STORAGE_BUCKET,
      key: row.objectKey,
      uploadId: row.multipartUploadId,
    })
  }
  await getDb().update(storageUploads).set({ status: "aborted" }).where(eq(storageUploads.id, row.id))
}