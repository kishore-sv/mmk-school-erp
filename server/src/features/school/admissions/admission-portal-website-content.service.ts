import { and, desc, eq, isNull } from "drizzle-orm"
import { z } from "zod"

import { getDb } from "../../../db"
import {
  admissionPortalAnnouncements,
  admissionPortalFacilities,
  admissionPortalMedia,
  admissionPortalTestimonials,
  storageUploads,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { assetUrl } from "../../../storage/asset-url"
import { ApiError } from "../../platform/errors"
import { portalMediaPatchSchema } from "./admission-portal-asset.service"
import { isGalleryPortalMediaCategory } from "./admission-portal-media-categories"

export const facilityBodySchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(4000).optional(),
  imageStorageKey: z.string().max(500).optional().or(z.literal("")),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
  visible: z.boolean().optional(),
})

export const facilityPatchSchema = facilityBodySchema.partial()

export const announcementBodySchema = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().max(8000).optional(),
  imageStorageKey: z.string().max(500).optional().or(z.literal("")),
  publishAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  expiresAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  published: z.boolean().optional(),
})

export const announcementPatchSchema = announcementBodySchema.partial()

export const testimonialBodySchema = z.object({
  displayName: z.string().trim().min(1).max(120),
  relationship: z.string().max(120).optional(),
  body: z.string().trim().min(1).max(2000),
  imageStorageKey: z.string().max(500).optional().or(z.literal("")),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
  visible: z.boolean().optional(),
})

export const testimonialPatchSchema = testimonialBodySchema.partial()

async function assertSchoolStorageKey(schoolId: string, key: string | undefined | null) {
  if (!key?.trim()) {
    return
  }
  const [row] = await getDb()
    .select({ id: storageUploads.id })
    .from(storageUploads)
    .where(and(eq(storageUploads.schoolId, schoolId), eq(storageUploads.objectKey, key), eq(storageUploads.status, "completed")))
    .limit(1)
  if (!row) {
    throw new ApiError(400, "VALIDATION_ERROR", "The selected image is not available for this school.")
  }
}

export async function listPortalMedia(school: ResolvedSchool, includeArchived = false) {
  const rows = await getDb()
    .select({
      media: admissionPortalMedia,
      objectKey: storageUploads.objectKey,
      contentType: storageUploads.contentType,
    })
    .from(admissionPortalMedia)
    .innerJoin(storageUploads, eq(admissionPortalMedia.storageUploadId, storageUploads.id))
    .where(
      and(
        eq(admissionPortalMedia.schoolId, school.id),
        ...(includeArchived ? [] : [isNull(admissionPortalMedia.archivedAt)]),
      ),
    )
    .orderBy(admissionPortalMedia.sortOrder)

  const galleryRows = rows.filter((row) => isGalleryPortalMediaCategory(row.media.category))

  return Promise.all(
    galleryRows.map(async (row) => ({
      id: row.media.id,
      category: row.media.category,
      caption: row.media.caption,
      altText: row.media.altText,
      sortOrder: row.media.sortOrder,
      visible: row.media.visible,
      mediaKind: row.media.mediaKind,
      storageUploadId: row.media.storageUploadId,
      storageKey: row.objectKey,
      url: await assetUrl(row.objectKey),
      contentType: row.contentType,
      archivedAt: row.media.archivedAt?.toISOString() ?? null,
    })),
  )
}

export async function patchPortalMedia(school: ResolvedSchool, id: string, body: z.infer<typeof portalMediaPatchSchema>) {
  const parsed = portalMediaPatchSchema.parse(body)
  const [updated] = await getDb()
    .update(admissionPortalMedia)
  .set({ ...parsed, updatedAt: new Date() })
    .where(and(eq(admissionPortalMedia.id, id), eq(admissionPortalMedia.schoolId, school.id), isNull(admissionPortalMedia.archivedAt)))
    .returning()
  if (!updated) {
    throw new ApiError(404, "NOT_FOUND", "Media item not found.")
  }
  return { ok: true }
}

export async function archivePortalMedia(school: ResolvedSchool, id: string) {
  const [updated] = await getDb()
    .update(admissionPortalMedia)
    .set({ archivedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(admissionPortalMedia.id, id), eq(admissionPortalMedia.schoolId, school.id), isNull(admissionPortalMedia.archivedAt)))
    .returning()
  if (!updated) {
    throw new ApiError(404, "NOT_FOUND", "Media item not found.")
  }
  return { ok: true }
}

export async function listFacilities(school: ResolvedSchool) {
  const rows = await getDb()
    .select()
    .from(admissionPortalFacilities)
    .where(and(eq(admissionPortalFacilities.schoolId, school.id), isNull(admissionPortalFacilities.archivedAt)))
    .orderBy(admissionPortalFacilities.sortOrder)
  return Promise.all(
    rows.map(async (row) => ({
      id: row.id,
      title: row.title,
      description: row.description,
      imageStorageKey: row.imageStorageKey,
      imageUrl: row.imageStorageKey ? await assetUrl(row.imageStorageKey) : null,
      sortOrder: row.sortOrder,
      visible: row.visible,
    })),
  )
}

export async function createFacility(school: ResolvedSchool, body: z.infer<typeof facilityBodySchema>) {
  const parsed = facilityBodySchema.parse(body)
  await assertSchoolStorageKey(school.id, parsed.imageStorageKey)
  const [maxRow] = await getDb()
    .select({ sortOrder: admissionPortalFacilities.sortOrder })
    .from(admissionPortalFacilities)
    .where(eq(admissionPortalFacilities.schoolId, school.id))
    .orderBy(desc(admissionPortalFacilities.sortOrder))
    .limit(1)
  const [row] = await getDb()
    .insert(admissionPortalFacilities)
    .values({
      schoolId: school.id,
      title: parsed.title,
      description: parsed.description ?? "",
      imageStorageKey: parsed.imageStorageKey?.trim() || null,
      sortOrder: parsed.sortOrder ?? (maxRow?.sortOrder ?? -1) + 1,
      visible: parsed.visible ?? true,
    })
    .returning()
  return { id: row!.id }
}

export async function patchFacility(school: ResolvedSchool, id: string, body: z.infer<typeof facilityPatchSchema>) {
  const parsed = facilityPatchSchema.parse(body)
  if (parsed.imageStorageKey !== undefined) {
    await assertSchoolStorageKey(school.id, parsed.imageStorageKey || null)
  }
  const [updated] = await getDb()
    .update(admissionPortalFacilities)
    .set({
      ...(parsed.title !== undefined ? { title: parsed.title } : {}),
      ...(parsed.description !== undefined ? { description: parsed.description } : {}),
      ...(parsed.imageStorageKey !== undefined ? { imageStorageKey: parsed.imageStorageKey?.trim() || null } : {}),
      ...(parsed.sortOrder !== undefined ? { sortOrder: parsed.sortOrder } : {}),
      ...(parsed.visible !== undefined ? { visible: parsed.visible } : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(admissionPortalFacilities.id, id), eq(admissionPortalFacilities.schoolId, school.id), isNull(admissionPortalFacilities.archivedAt)))
    .returning()
  if (!updated) {
    throw new ApiError(404, "NOT_FOUND", "Facility not found.")
  }
  return { ok: true }
}

export async function archiveFacility(school: ResolvedSchool, id: string) {
  const [updated] = await getDb()
    .update(admissionPortalFacilities)
    .set({ archivedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(admissionPortalFacilities.id, id), eq(admissionPortalFacilities.schoolId, school.id)))
    .returning()
  if (!updated) {
    throw new ApiError(404, "NOT_FOUND", "Facility not found.")
  }
  return { ok: true }
}

export async function listAnnouncements(school: ResolvedSchool) {
  const rows = await getDb()
    .select()
    .from(admissionPortalAnnouncements)
    .where(and(eq(admissionPortalAnnouncements.schoolId, school.id), isNull(admissionPortalAnnouncements.archivedAt)))
    .orderBy(desc(admissionPortalAnnouncements.updatedAt))
  return Promise.all(
    rows.map(async (row) => ({
      id: row.id,
      title: row.title,
      body: row.body,
      imageStorageKey: row.imageStorageKey,
      imageUrl: row.imageStorageKey ? await assetUrl(row.imageStorageKey) : null,
      publishAt: row.publishAt,
      expiresAt: row.expiresAt,
      published: row.published,
    })),
  )
}

export async function createAnnouncement(school: ResolvedSchool, body: z.infer<typeof announcementBodySchema>) {
  const parsed = announcementBodySchema.parse(body)
  await assertSchoolStorageKey(school.id, parsed.imageStorageKey)
  const [row] = await getDb()
    .insert(admissionPortalAnnouncements)
    .values({
      schoolId: school.id,
      title: parsed.title,
      body: parsed.body ?? "",
      imageStorageKey: parsed.imageStorageKey?.trim() || null,
      publishAt: parsed.publishAt?.trim() || null,
      expiresAt: parsed.expiresAt?.trim() || null,
      published: parsed.published ?? false,
    })
    .returning()
  return { id: row!.id }
}

export async function patchAnnouncement(school: ResolvedSchool, id: string, body: z.infer<typeof announcementPatchSchema>) {
  const parsed = announcementPatchSchema.parse(body)
  if (parsed.imageStorageKey !== undefined) {
    await assertSchoolStorageKey(school.id, parsed.imageStorageKey || null)
  }
  const [updated] = await getDb()
    .update(admissionPortalAnnouncements)
    .set({
      ...(parsed.title !== undefined ? { title: parsed.title } : {}),
      ...(parsed.body !== undefined ? { body: parsed.body } : {}),
      ...(parsed.imageStorageKey !== undefined ? { imageStorageKey: parsed.imageStorageKey?.trim() || null } : {}),
      ...(parsed.publishAt !== undefined ? { publishAt: parsed.publishAt?.trim() || null } : {}),
      ...(parsed.expiresAt !== undefined ? { expiresAt: parsed.expiresAt?.trim() || null } : {}),
      ...(parsed.published !== undefined ? { published: parsed.published } : {}),
      updatedAt: new Date(),
    })
    .where(
      and(eq(admissionPortalAnnouncements.id, id), eq(admissionPortalAnnouncements.schoolId, school.id), isNull(admissionPortalAnnouncements.archivedAt)),
    )
    .returning()
  if (!updated) {
    throw new ApiError(404, "NOT_FOUND", "Announcement not found.")
  }
  return { ok: true }
}

export async function archiveAnnouncement(school: ResolvedSchool, id: string) {
  const [updated] = await getDb()
    .update(admissionPortalAnnouncements)
    .set({ archivedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(admissionPortalAnnouncements.id, id), eq(admissionPortalAnnouncements.schoolId, school.id)))
    .returning()
  if (!updated) {
    throw new ApiError(404, "NOT_FOUND", "Announcement not found.")
  }
  return { ok: true }
}

export async function listTestimonials(school: ResolvedSchool) {
  const rows = await getDb()
    .select()
    .from(admissionPortalTestimonials)
    .where(and(eq(admissionPortalTestimonials.schoolId, school.id), isNull(admissionPortalTestimonials.archivedAt)))
    .orderBy(admissionPortalTestimonials.sortOrder)
  return Promise.all(
    rows.map(async (row) => ({
      id: row.id,
      displayName: row.displayName,
      relationship: row.relationship,
      body: row.body,
      imageStorageKey: row.imageStorageKey,
      imageUrl: row.imageStorageKey ? await assetUrl(row.imageStorageKey) : null,
      sortOrder: row.sortOrder,
      visible: row.visible,
    })),
  )
}

export async function createTestimonial(school: ResolvedSchool, body: z.infer<typeof testimonialBodySchema>) {
  const parsed = testimonialBodySchema.parse(body)
  await assertSchoolStorageKey(school.id, parsed.imageStorageKey)
  const [maxRow] = await getDb()
    .select({ sortOrder: admissionPortalTestimonials.sortOrder })
    .from(admissionPortalTestimonials)
    .where(eq(admissionPortalTestimonials.schoolId, school.id))
    .orderBy(desc(admissionPortalTestimonials.sortOrder))
    .limit(1)
  const [row] = await getDb()
    .insert(admissionPortalTestimonials)
    .values({
      schoolId: school.id,
      displayName: parsed.displayName,
      relationship: parsed.relationship ?? "",
      body: parsed.body,
      imageStorageKey: parsed.imageStorageKey?.trim() || null,
      sortOrder: parsed.sortOrder ?? (maxRow?.sortOrder ?? -1) + 1,
      visible: parsed.visible ?? true,
    })
    .returning()
  return { id: row!.id }
}

export async function patchTestimonial(school: ResolvedSchool, id: string, body: z.infer<typeof testimonialPatchSchema>) {
  const parsed = testimonialPatchSchema.parse(body)
  if (parsed.imageStorageKey !== undefined) {
    await assertSchoolStorageKey(school.id, parsed.imageStorageKey || null)
  }
  const [updated] = await getDb()
    .update(admissionPortalTestimonials)
    .set({
      ...(parsed.displayName !== undefined ? { displayName: parsed.displayName } : {}),
      ...(parsed.relationship !== undefined ? { relationship: parsed.relationship } : {}),
      ...(parsed.body !== undefined ? { body: parsed.body } : {}),
      ...(parsed.imageStorageKey !== undefined ? { imageStorageKey: parsed.imageStorageKey?.trim() || null } : {}),
      ...(parsed.sortOrder !== undefined ? { sortOrder: parsed.sortOrder } : {}),
      ...(parsed.visible !== undefined ? { visible: parsed.visible } : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(admissionPortalTestimonials.id, id), eq(admissionPortalTestimonials.schoolId, school.id), isNull(admissionPortalTestimonials.archivedAt)))
    .returning()
  if (!updated) {
    throw new ApiError(404, "NOT_FOUND", "Testimonial not found.")
  }
  return { ok: true }
}

export async function archiveTestimonial(school: ResolvedSchool, id: string) {
  const [updated] = await getDb()
    .update(admissionPortalTestimonials)
    .set({ archivedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(admissionPortalTestimonials.id, id), eq(admissionPortalTestimonials.schoolId, school.id)))
    .returning()
  if (!updated) {
    throw new ApiError(404, "NOT_FOUND", "Testimonial not found.")
  }
  return { ok: true }
}