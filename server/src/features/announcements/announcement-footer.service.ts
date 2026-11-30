import { randomUUID } from "node:crypto"

import { eq } from "drizzle-orm"
import { z } from "zod"

import { env } from "../../config"
import { getDb } from "../../db"
import {
  platformAnnouncementFooter,
  schoolAnnouncementFooter,
  schools,
  storageUploads,
} from "../../db/schema"
import { assetUrl } from "../../storage/asset-url"
import { createStorageProvider } from "../../storage"
import { ApiError } from "../platform/errors"
import { insertAudit } from "../platform/audit/audit.repository"
import { insertSchoolAudit } from "../school/audit"
import type { AnnouncementFooterDto } from "./announcement-dto"
import { footerImageIntentSchema, updateAnnouncementFooterSchema } from "./announcement-footer-schemas"

const FOOTER_IMAGE_EXT = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
} as const

type FooterSettingsDto = {
  enabled: boolean
  bodyText: string | null
  imageStorageUploadId: string | null
  imageUrl: string | null
}

async function imageUrlForUpload(uploadId: string | null | undefined) {
  if (!uploadId) {
    return null
  }
  const db = getDb()
  const [upload] = await db.select().from(storageUploads).where(eq(storageUploads.id, uploadId)).limit(1)
  if (!upload || upload.status !== "completed") {
    return null
  }
  return assetUrl(upload.objectKey)
}

async function getOrCreatePlatformRow() {
  const db = getDb()
  const [existing] = await db.select().from(platformAnnouncementFooter).limit(1)
  if (existing) {
    return existing
  }
  const [created] = await db.insert(platformAnnouncementFooter).values({ enabled: false }).returning()
  return created!
}

async function getOrCreateSchoolRow(schoolId: string, tenantId: string) {
  const db = getDb()
  const [existing] = await db
    .select()
    .from(schoolAnnouncementFooter)
    .where(eq(schoolAnnouncementFooter.schoolId, schoolId))
    .limit(1)
  if (existing) {
    return existing
  }
  const [created] = await db
    .insert(schoolAnnouncementFooter)
    .values({ schoolId, tenantId, enabled: false })
    .returning()
  return created!
}

function toSettingsDto(row: {
  enabled: boolean
  bodyText: string | null
  imageStorageUploadId: string | null
}, imageUrl: string | null): FooterSettingsDto {
  return {
    enabled: row.enabled,
    bodyText: row.bodyText,
    imageStorageUploadId: row.imageStorageUploadId,
    imageUrl,
  }
}

export async function getPlatformFooterSettings() {
  const row = await getOrCreatePlatformRow()
  const imageUrl = await imageUrlForUpload(row.imageStorageUploadId)
  return toSettingsDto(row, imageUrl)
}

export async function updatePlatformFooterSettings(
  platformAdminId: string,
  input: z.infer<typeof updateAnnouncementFooterSchema>,
  audit: {
    ipAddress?: string | null
    userAgent?: string | null
    correlationId?: string | null
  },
) {
  const db = getDb()
  const row = await getOrCreatePlatformRow()
  let imageStorageUploadId = row.imageStorageUploadId
  if (input.clearImage) {
    imageStorageUploadId = null
  } else if (input.imageStorageUploadId !== undefined) {
    if (input.imageStorageUploadId) {
      await assertFooterUploadComplete(input.imageStorageUploadId, "platform", null)
    }
    imageStorageUploadId = input.imageStorageUploadId
  }
  const [updated] = await db
    .update(platformAnnouncementFooter)
    .set({
      enabled: input.enabled,
      bodyText: input.bodyText,
      imageStorageUploadId,
      updatedAt: new Date(),
      updatedByPlatformAdminId: platformAdminId,
    })
    .where(eq(platformAnnouncementFooter.id, row.id))
    .returning()
  const imageUrl = await imageUrlForUpload(updated.imageStorageUploadId)
  await insertAudit(getDb(), {
    actorAdminId: platformAdminId,
    action: "platform.announcement_footer_updated",
    entityType: "platform_announcement_footer",
    entityId: updated.id,
    afterData: { enabled: updated.enabled },
    ...audit,
  })
  return toSettingsDto(updated, imageUrl)
}

export async function getSchoolFooterSettings(schoolId: string, tenantId: string) {
  const row = await getOrCreateSchoolRow(schoolId, tenantId)
  const imageUrl = await imageUrlForUpload(row.imageStorageUploadId)
  return toSettingsDto(row, imageUrl)
}

export async function updateSchoolFooterSettings(
  schoolId: string,
  tenantId: string,
  schoolAdminId: string,
  input: z.infer<typeof updateAnnouncementFooterSchema>,
  audit: {
    ipAddress?: string | null
    userAgent?: string | null
    correlationId?: string | null
  },
) {
  const db = getDb()
  const row = await getOrCreateSchoolRow(schoolId, tenantId)
  let imageStorageUploadId = row.imageStorageUploadId
  if (input.clearImage) {
    imageStorageUploadId = null
  } else if (input.imageStorageUploadId !== undefined) {
    if (input.imageStorageUploadId) {
      await assertFooterUploadComplete(input.imageStorageUploadId, "school", schoolId)
    }
    imageStorageUploadId = input.imageStorageUploadId
  }
  const [updated] = await db
    .update(schoolAnnouncementFooter)
    .set({
      enabled: input.enabled,
      bodyText: input.bodyText,
      imageStorageUploadId,
      updatedAt: new Date(),
      updatedBySchoolAdminId: schoolAdminId,
    })
    .where(eq(schoolAnnouncementFooter.schoolId, schoolId))
    .returning()
  const imageUrl = await imageUrlForUpload(updated.imageStorageUploadId)
  await insertSchoolAudit(getDb(), {
    schoolId,
    actorAdminId: schoolAdminId,
    action: "school.announcement_footer_updated",
    entityType: "school_announcement_footer",
    entityId: schoolId,
    afterData: { enabled: updated.enabled },
    ...audit,
  })
  return toSettingsDto(updated, imageUrl)
}

async function assertFooterUploadComplete(uploadId: string, scope: "platform" | "school", schoolId: string | null) {
  const db = getDb()
  const [upload] = await db.select().from(storageUploads).where(eq(storageUploads.id, uploadId)).limit(1)
  if (!upload || upload.purpose !== "announcement_footer_image" || upload.status !== "completed") {
    throw new ApiError(400, "VALIDATION_ERROR", "Complete the image upload before saving.")
  }
  if (scope === "school" && upload.schoolId !== schoolId) {
    throw new ApiError(403, "FORBIDDEN", "This upload does not belong to your school.")
  }
  if (scope === "platform" && upload.schoolId !== null) {
    throw new ApiError(403, "FORBIDDEN", "This upload does not belong to platform settings.")
  }
}

export async function createPlatformFooterImageIntent(
  platformAdminId: string,
  input: z.infer<typeof footerImageIntentSchema>,
) {
  const uploadId = randomUUID()
  const ext = FOOTER_IMAGE_EXT[input.contentType]
  const objectKey = `platform/announcements/footer/${uploadId}.${ext}`
  const storage = createStorageProvider(env)
  const presigned = await storage.createPresignedUploadUrl(
    { bucket: env.STORAGE_BUCKET, key: objectKey },
    { contentType: input.contentType, contentLength: input.contentLength },
  )
  await getDb().insert(storageUploads).values({
    id: uploadId,
    schoolId: null,
    tenantId: null,
    purpose: "announcement_footer_image",
    objectKey,
    contentType: input.contentType,
    contentLength: input.contentLength,
    status: "pending",
    actorKind: "platform_admin",
    actorId: platformAdminId,
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
  })
  return { uploadId, presigned }
}

export async function createSchoolFooterImageIntent(
  schoolId: string,
  tenantId: string,
  schoolAdminId: string,
  input: z.infer<typeof footerImageIntentSchema>,
) {
  const uploadId = randomUUID()
  const ext = FOOTER_IMAGE_EXT[input.contentType]
  const objectKey = `tenants/${tenantId}/schools/${schoolId}/announcements/footer/${uploadId}.${ext}`
  const storage = createStorageProvider(env)
  const presigned = await storage.createPresignedUploadUrl(
    { bucket: env.STORAGE_BUCKET, key: objectKey },
    { contentType: input.contentType, contentLength: input.contentLength },
  )
  await getDb().insert(storageUploads).values({
    id: uploadId,
    schoolId,
    tenantId,
    purpose: "announcement_footer_image",
    objectKey,
    contentType: input.contentType,
    contentLength: input.contentLength,
    status: "pending",
    actorKind: "school_admin",
    actorId: schoolAdminId,
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
  })
  return { uploadId, presigned }
}

export async function completePlatformFooterImageUpload(platformAdminId: string, uploadId: string) {
  return completeFooterImageUpload(uploadId, "platform_admin", platformAdminId, null)
}

export async function completeSchoolFooterImageUpload(
  schoolId: string,
  schoolAdminId: string,
  uploadId: string,
) {
  return completeFooterImageUpload(uploadId, "school_admin", schoolAdminId, schoolId)
}

async function completeFooterImageUpload(
  uploadId: string,
  actorKind: "platform_admin" | "school_admin",
  actorId: string,
  schoolId: string | null,
) {
  const db = getDb()
  const [upload] = await db.select().from(storageUploads).where(eq(storageUploads.id, uploadId)).limit(1)
  if (!upload || upload.purpose !== "announcement_footer_image" || upload.status !== "pending") {
    throw new ApiError(409, "INVALID_STATE", "This upload is not available for completion.")
  }
  if (upload.actorKind !== actorKind || upload.actorId !== actorId) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this upload.")
  }
  if (schoolId && upload.schoolId !== schoolId) {
    throw new ApiError(403, "FORBIDDEN", "This upload does not belong to your school.")
  }
  if (!schoolId && upload.schoolId !== null) {
    throw new ApiError(403, "FORBIDDEN", "This upload does not belong to platform settings.")
  }
  const storage = createStorageProvider(env)
  const metadata = await storage.getObjectMetadata({ bucket: env.STORAGE_BUCKET, key: upload.objectKey })
  if (!metadata.size || metadata.size > upload.contentLength || metadata.size > 2_000_000) {
    throw new ApiError(400, "FILE_TOO_LARGE", "The uploaded file does not match the declared size.")
  }
  await db
    .update(storageUploads)
    .set({ status: "completed", completedAt: new Date() })
    .where(eq(storageUploads.id, upload.id))
  return { uploadId: upload.id, status: "completed" as const }
}

export async function resolveInboxFooter(
  scope: "school" | "platform",
  schoolId: string | null,
): Promise<AnnouncementFooterDto | undefined> {
  const db = getDb()
  if (scope === "platform") {
    const [row] = await db.select().from(platformAnnouncementFooter).limit(1)
    if (!row?.enabled || (!row.bodyText?.trim() && !row.imageStorageUploadId)) {
      return undefined
    }
    const imageUrl = row.imageStorageUploadId ? await imageUrlForUpload(row.imageStorageUploadId) : null
    return { enabled: true, bodyText: row.bodyText, imageUrl }
  }
  if (!schoolId) {
    return undefined
  }
  const [row] = await db
    .select()
    .from(schoolAnnouncementFooter)
    .where(eq(schoolAnnouncementFooter.schoolId, schoolId))
    .limit(1)
  if (!row?.enabled || (!row.bodyText?.trim() && !row.imageStorageUploadId)) {
    return undefined
  }
  const imageUrl = row.imageStorageUploadId ? await imageUrlForUpload(row.imageStorageUploadId) : null
  return { enabled: true, bodyText: row.bodyText, imageUrl }
}

export async function resolveFromName(scope: "school" | "platform", schoolId: string | null): Promise<string> {
  if (scope === "platform") {
    return "MMK Platform"
  }
  if (!schoolId) {
    return "School"
  }
  const db = getDb()
  const [school] = await db.select({ name: schools.name }).from(schools).where(eq(schools.id, schoolId)).limit(1)
  return school?.name ?? "School"
}