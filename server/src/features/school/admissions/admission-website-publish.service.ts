import { and, desc, eq, inArray, isNull } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  admissionPortalAnnouncements,
  admissionPortalFacilities,
  admissionPortalMedia,
  admissionPortalTestimonials,
  grades,
  storageUploads,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { assetUrl } from "../../../storage/asset-url"
import { log } from "../../../utils/logger"
import {
  ensureStandardWebsiteDraft,
  type AdmissionPublishedStandardWebsite,
  type AdmissionStandardWebsiteDraft,
} from "./admission-website-model"
import { isGalleryPortalMediaCategory } from "./admission-portal-media-categories"

function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

function announcementIsPublic(row: typeof admissionPortalAnnouncements.$inferSelect): boolean {
  if (!row.published || row.archivedAt) {
    return false
  }
  const today = todayIso()
  if (row.publishAt && row.publishAt > today) {
    return false
  }
  if (row.expiresAt && row.expiresAt < today) {
    return false
  }
  return true
}

export async function buildPublishedStandardWebsite(
  school: ResolvedSchool,
  draft: unknown,
): Promise<AdmissionPublishedStandardWebsite> {
  const normalized = ensureStandardWebsiteDraft(draft, school.name, school.description)
  const db = getDb()

  const gradeRows = await db
    .select({ name: grades.name })
    .from(grades)
    .where(and(eq(grades.schoolId, school.id), eq(grades.status, "active")))
    .orderBy(grades.displayOrder)

  type MediaRow = { media: typeof admissionPortalMedia.$inferSelect; objectKey: string }
  let mediaRows: MediaRow[] = []
  let facilityRows: (typeof admissionPortalFacilities.$inferSelect)[] = []
  let announcementRows: (typeof admissionPortalAnnouncements.$inferSelect)[] = []
  let testimonialRows: (typeof admissionPortalTestimonials.$inferSelect)[] = []

  try {
    ;[mediaRows, facilityRows, announcementRows, testimonialRows] = await Promise.all([
      db
        .select({ media: admissionPortalMedia, objectKey: storageUploads.objectKey })
        .from(admissionPortalMedia)
        .innerJoin(storageUploads, eq(admissionPortalMedia.storageUploadId, storageUploads.id))
        .where(
          and(eq(admissionPortalMedia.schoolId, school.id), isNull(admissionPortalMedia.archivedAt), eq(admissionPortalMedia.visible, true)),
        ),
      db
        .select()
        .from(admissionPortalFacilities)
        .where(
          and(eq(admissionPortalFacilities.schoolId, school.id), isNull(admissionPortalFacilities.archivedAt), eq(admissionPortalFacilities.visible, true)),
        )
        .orderBy(admissionPortalFacilities.sortOrder),
      db.select().from(admissionPortalAnnouncements).where(eq(admissionPortalAnnouncements.schoolId, school.id)),
      db
        .select()
        .from(admissionPortalTestimonials)
        .where(
          and(
            eq(admissionPortalTestimonials.schoolId, school.id),
            isNull(admissionPortalTestimonials.archivedAt),
            eq(admissionPortalTestimonials.visible, true),
          ),
        )
        .orderBy(admissionPortalTestimonials.sortOrder),
    ])
  } catch (error) {
    log.warn("admission portal website content tables unavailable; run server db:migrate", {
      schoolId: school.id,
      error: error instanceof Error ? error.message : String(error),
    })
  }

  const media: AdmissionPublishedStandardWebsite["media"] = {}
  const galleryMediaRows = mediaRows.filter((row) => isGalleryPortalMediaCategory(row.media.category))
  for (const row of galleryMediaRows) {
    media[row.media.id] = {
      url: (await assetUrl(row.objectKey)) ?? "",
      alt: row.media.altText || row.media.caption || "",
      caption: row.media.caption,
      category: row.media.category,
      mediaKind: row.media.mediaKind,
      storageKey: row.objectKey,
    }
  }

  const brandingKeys = collectStorageKeys(normalized)
  for (const key of brandingKeys) {
    if (!key || media[key]) {
      continue
    }
    const url = await assetUrl(key)
    if (url) {
      media[key] = { url, alt: "", caption: "", category: "", mediaKind: "image", storageKey: key }
    }
  }

  const previewIds = normalized.home.galleryPreview.mediaIds
  const galleryMedia =
    previewIds.length > 0
      ? galleryMediaRows.filter((row) => previewIds.includes(row.media.id))
      : galleryMediaRows.filter((row) => row.media.mediaKind === "image").slice(0, 8)

  // Always publish every visible testimonial. Draft testimonialIds may lag after new quotes are added in the CMS.
  const selectedTestimonials = testimonialRows

  const publicAnnouncements = announcementRows.filter(announcementIsPublic).slice(0, 20)

  const published: AdmissionPublishedStandardWebsite = {
    ...normalized,
    pages: {
      ...normalized.pages,
      home: { ...normalized.pages.home, enabled: true },
      contact: { ...normalized.pages.contact, enabled: true },
    },
    navigation: normalized.navigation.map((item) =>
      item.pageId === "home" || item.pageId === "contact" ? { ...item, enabled: true } : item,
    ),
    media,
    facilities: await Promise.all(
      facilityRows.map(async (row) => ({
        id: row.id,
        title: row.title,
        description: row.description,
        imageUrl: row.imageStorageKey ? await assetUrl(row.imageStorageKey) : null,
      })),
    ),
    announcements: await Promise.all(
      publicAnnouncements.map(async (row) => ({
        id: row.id,
        title: row.title,
        body: row.body,
        imageUrl: row.imageStorageKey ? await assetUrl(row.imageStorageKey) : null,
        publishAt: row.publishAt,
      })),
    ),
    testimonials: await Promise.all(
      selectedTestimonials.map(async (row) => ({
        id: row.id,
        displayName: row.displayName,
        relationship: row.relationship,
        body: row.body,
        imageUrl: row.imageStorageKey ? await assetUrl(row.imageStorageKey) : null,
      })),
    ),
    erpSnapshot: {
      board: school.board,
      classNames: gradeRows.map((g) => g.name),
      description: school.description,
    },
  }

  const autoGalleryPreviewIds = galleryMediaRows
    .filter((row) => row.media.mediaKind === "image")
    .slice(0, 8)
    .map((row) => row.media.id)
  let galleryPreviewIds = published.home.galleryPreview.mediaIds.filter((id) => {
    const entry = media[id]
    return Boolean(entry?.url) && entry.mediaKind === "image"
  })
  if (galleryPreviewIds.length === 0) {
    galleryPreviewIds =
      galleryMedia.length > 0 ? galleryMedia.map((row) => row.media.id) : autoGalleryPreviewIds
  }
  published.home.galleryPreview.mediaIds = galleryPreviewIds

  published.home.testimonials.testimonialIds = published.testimonials.map((row) => row.id)

  if (!published.academics.boardNote.trim() && school.board) {
    published.academics.boardNote = school.board
  }

  const heroImageKey = published.home.hero.imageStorageKey?.trim() || school.bannerStorageKey
  published.home.hero.imageUrl = heroImageKey ? await assetUrl(heroImageKey) : null
  published.home.hero.videoUrl = published.home.hero.videoStorageKey
    ? await assetUrl(published.home.hero.videoStorageKey)
    : null
  published.home.hero.videoPosterUrl = published.home.hero.videoPosterStorageKey
    ? await assetUrl(published.home.hero.videoPosterStorageKey)
    : published.home.hero.imageUrl

  return published
}

function collectStorageKeys(draft: AdmissionStandardWebsiteDraft): string[] {
  const keys: string[] = []
  const push = (value?: string) => {
    if (value?.trim()) {
      keys.push(value.trim())
    }
  }
  push(draft.home.hero.imageStorageKey)
  push(draft.home.hero.videoStorageKey)
  push(draft.home.hero.videoPosterStorageKey)
  push(draft.home.principal.photoStorageKey)
  push(draft.about.chairman.photoStorageKey)
  for (const card of draft.home.whyChoose.cards) {
    push(card.imageStorageKey)
  }
  return keys
}

export async function loadStorageKeysForSchool(schoolId: string, keys: string[]): Promise<Set<string>> {
  if (keys.length === 0) {
    return new Set()
  }
  const rows = await getDb()
    .select({ objectKey: storageUploads.objectKey })
    .from(storageUploads)
    .where(
      and(
        eq(storageUploads.schoolId, schoolId),
        eq(storageUploads.status, "completed"),
        inArray(storageUploads.objectKey, keys),
      ),
    )
  return new Set(rows.map((row) => row.objectKey))
}