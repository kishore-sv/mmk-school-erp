import { randomUUID } from "node:crypto"

import { and, desc, eq } from "drizzle-orm"
import { z } from "zod"

import { env } from "../../../config"
import { getDb } from "../../../db"
import {
  admissionPortalMedia,
  schools,
  storageUploads,
} from "../../../db/schema"
import { createStorageProvider } from "../../../storage"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import { portalAssetIntentSchema } from "./admission-portal-builder.schemas"
import { skipPortalMediaLibraryOnUpload } from "./admission-portal-media-categories"

const IMAGE_MIME = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
} as const

const VIDEO_MIME = {
  "video/mp4": "mp4",
  "video/webm": "webm",
} as const

const ALL_MIME = { ...IMAGE_MIME, ...VIDEO_MIME } as const

const LIMITS = {
  image: 8_000_000,
  video: 50_000_000,
} as const

export const portalMediaPatchSchema = z.object({
  category: z.string().max(80).optional(),
  caption: z.string().max(500).optional(),
  altText: z.string().max(200).optional(),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
  visible: z.boolean().optional(),
})

export const portalAssetIntentBodySchema = portalAssetIntentSchema.extend({
  mediaKind: z.enum(["image", "video"]).default("image"),
  category: z.string().max(80).optional(),
})

function magicOk(contentType: string, bytes: Uint8Array): boolean {
  if (contentType === "image/png") {
    return bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
  }
  if (contentType === "image/jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  }
  if (contentType === "image/webp") {
    const text = new TextDecoder().decode(bytes.subarray(0, 12))
    return text.startsWith("RIFF") && text.includes("WEBP")
  }
  if (contentType === "video/mp4") {
    return bytes.length >= 12
  }
  if (contentType === "video/webm") {
    return bytes.length >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3
  }
  return false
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
  if (row.expiresAt.getTime() <= Date.now() && row.status === "pending") {
    throw new ApiError(400, "UPLOAD_EXPIRED", "The upload URL has expired.")
  }
  if (!row.objectKey.startsWith(`tenants/${row.tenantId}/schools/${row.schoolId}/`)) {
    throw new ApiError(403, "FORBIDDEN", "The upload is not available.")
  }
  return row
}

export async function initiatePortalAssetUpload(
  schoolId: string,
  adminId: string,
  input: z.infer<typeof portalAssetIntentBodySchema>,
) {
  const limit = input.mediaKind === "video" ? LIMITS.video : LIMITS.image
  if (input.contentLength > limit) {
    throw new ApiError(400, "FILE_TOO_LARGE", "The file is larger than the allowed size.")
  }
  const school = await loadSchool(schoolId)
  const id = randomUUID()
  const ext = ALL_MIME[input.contentType as keyof typeof ALL_MIME]
  if (!ext) {
    throw new ApiError(400, "FILE_TYPE_NOT_ALLOWED", "This file type is not supported.")
  }
  const objectKey = `tenants/${school.tenantId}/schools/${school.id}/admissions/portal-assets/${id}.${ext}`
  const storage = createStorageProvider(env)
  const presigned = await storage.createPresignedUploadUrl(
    { bucket: env.STORAGE_BUCKET, key: objectKey },
    { contentType: input.contentType, contentLength: input.contentLength },
  )
  await getDb().insert(storageUploads).values({
    id,
    schoolId: school.id,
    tenantId: school.tenantId,
    purpose: "admission_portal_asset",
    objectKey,
    contentType: input.contentType,
    contentLength: input.contentLength,
    status: "pending",
    actorKind: "school_admin",
    actorId: adminId,
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
  })
  return { uploadId: id, objectKey, presigned, multipart: false }
}

export async function completePortalAssetUpload(
  schoolId: string,
  uploadId: string,
  adminId: string,
  options: { category?: string; caption?: string; altText?: string; mediaKind?: "image" | "video" },
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const row = await ownedUpload(schoolId, uploadId)
  if (row.status !== "pending") {
    throw new ApiError(409, "INVALID_STATE", "This upload is already finished.")
  }
  if (row.purpose !== "admission_portal_asset") {
    throw new ApiError(400, "VALIDATION_ERROR", "Invalid upload purpose.")
  }
  const storage = createStorageProvider(env)
  const metadata = await storage.getObjectMetadata({ bucket: env.STORAGE_BUCKET, key: row.objectKey })
  if (!metadata.size || metadata.size > row.contentLength) {
    throw new ApiError(400, "FILE_TOO_LARGE", "The uploaded file does not match the declared size.")
  }
  const prefix = await storage.downloadObject({ bucket: env.STORAGE_BUCKET, key: row.objectKey })
  if (!magicOk(row.contentType, prefix)) {
    await storage.deleteObject({ bucket: env.STORAGE_BUCKET, key: row.objectKey })
    await getDb().update(storageUploads).set({ status: "failed" }).where(eq(storageUploads.id, row.id))
    throw new ApiError(400, "FILE_TYPE_NOT_ALLOWED", "The file contents do not match an allowed type.")
  }
  await getDb().update(storageUploads).set({ status: "completed", completedAt: new Date() }).where(eq(storageUploads.id, row.id))

  const category = options.category?.trim() ?? ""
  if (skipPortalMediaLibraryOnUpload(category)) {
    await insertSchoolAudit(getDb(), {
      schoolId,
      actorAdminId: adminId,
      action: "admission.portal_asset_uploaded",
      entityType: "storage_upload",
      entityId: row.id,
      afterData: { objectKey: row.objectKey, category },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
    return { mediaId: null, objectKey: row.objectKey, storageUploadId: row.id }
  }

  const mediaKind =
    options.mediaKind ?? (row.contentType.startsWith("video/") ? "video" : ("image" as const))
  const [maxOrder] = await getDb()
    .select({ sortOrder: admissionPortalMedia.sortOrder })
    .from(admissionPortalMedia)
    .where(eq(admissionPortalMedia.schoolId, schoolId))
    .orderBy(desc(admissionPortalMedia.sortOrder))
    .limit(1)

  const [media] = await getDb()
    .insert(admissionPortalMedia)
    .values({
      schoolId,
      storageUploadId: row.id,
      category,
      caption: options.caption ?? "",
      altText: options.altText ?? "",
      sortOrder: (maxOrder?.sortOrder ?? -1) + 1,
      mediaKind,
    })
    .returning()

  await insertSchoolAudit(getDb(), {
    schoolId,
    actorAdminId: adminId,
    action: "admission.portal_media_uploaded",
    entityType: "admission_portal_media",
    entityId: media!.id,
    afterData: { objectKey: row.objectKey, mediaKind },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })

  return { mediaId: media!.id, objectKey: row.objectKey, storageUploadId: row.id }
}

export async function abortPortalAssetUpload(schoolId: string, uploadId: string) {
  const row = await ownedUpload(schoolId, uploadId)
  await getDb().update(storageUploads).set({ status: "aborted" }).where(eq(storageUploads.id, row.id))
}