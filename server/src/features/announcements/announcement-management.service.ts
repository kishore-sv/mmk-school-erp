import { and, desc, eq, sql } from "drizzle-orm"

import { getDb } from "../../db"
import {
  announcementAttachments,
  announcements,
  schools,
  storageUploads,
} from "../../db/schema"
import { ApiError } from "../platform/errors"
import { insertAudit } from "../platform/audit/audit.repository"
import { insertSchoolAudit } from "../school/audit"
import type { z } from "zod"
import type {
  createPlatformAnnouncementSchema,
  createSchoolAnnouncementSchema,
  updateAnnouncementSchema,
} from "./announcement-schemas"
import { listAttachmentsForAnnouncement } from "./announcement-attachments.service"
import { toManagementDto } from "./announcement-dto"
import { countAnnouncementRecipients, validateSchoolTargetingForPlatform } from "./announcement-targeting.service"

type AuditMeta = { ipAddress?: string; userAgent?: string; correlationId?: string }

export async function createSchoolDraft(
  schoolId: string,
  tenantId: string,
  adminId: string,
  input: z.infer<typeof createSchoolAnnouncementSchema>,
  audit: AuditMeta,
) {
  const db = getDb()
  const targeting = {
    audiences: input.targeting.audiences,
    classSections: input.targeting.classSections,
  }
  const [row] = await db
    .insert(announcements)
    .values({
      scope: "school",
      schoolId,
      tenantId,
      title: input.title,
      body: input.body,
      status: "draft",
      targeting,
      createdBySchoolAdminId: adminId,
    })
    .returning()
  if (!row) {
    throw new Error("Announcement insert failed.")
  }
  await insertSchoolAudit(db, {
    schoolId,
    actorAdminId: adminId,
    action: "announcement.create",
    entityType: "announcement",
    entityId: row.id,
    afterData: { id: row.id, title: row.title, scope: "school" },
    ...audit,
  })
  return toManagementDto(row)
}

export async function createPlatformDraft(
  platformAdminId: string,
  input: z.infer<typeof createPlatformAnnouncementSchema>,
  audit: AuditMeta,
) {
  const schoolIds = await validateSchoolTargetingForPlatform({
    schoolMode: input.schoolMode,
    schoolIds: input.schoolIds,
    audiences: input.targeting.audiences,
  })
  const db = getDb()
  const targeting = {
    schoolMode: input.schoolMode,
    schoolIds: input.schoolMode === "selected" ? schoolIds : undefined,
    audiences: input.targeting.audiences,
    classSections: input.targeting.classSections,
  }
  const [row] = await db
    .insert(announcements)
    .values({
      scope: "platform",
      schoolId: null,
      tenantId: null,
      title: input.title,
      body: input.body,
      status: "draft",
      targeting,
      createdByPlatformAdminId: platformAdminId,
    })
    .returning()
  if (!row) {
    throw new Error("Announcement insert failed.")
  }
  await insertAudit(db, {
    actorAdminId: platformAdminId,
    action: "announcement.create",
    entityType: "announcement",
    entityId: row.id,
    afterData: { id: row.id, title: row.title, scope: "platform" },
    ...audit,
  })
  return toManagementDto(row)
}

async function loadDraftOrScheduled(id: string) {
  const db = getDb()
  const [row] = await db.select().from(announcements).where(eq(announcements.id, id)).limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The announcement was not found.")
  }
  if (row.status !== "draft" && row.status !== "scheduled") {
    throw new ApiError(400, "INVALID_STATE", "Only drafts and scheduled announcements can be edited.")
  }
  return row
}

export async function updateSchoolDraft(
  schoolId: string,
  announcementId: string,
  adminId: string,
  input: z.infer<typeof updateAnnouncementSchema>,
  audit: AuditMeta,
) {
  const existing = await loadDraftOrScheduled(announcementId)
  if (existing.scope !== "school" || existing.schoolId !== schoolId) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this announcement.")
  }
  const db = getDb()
  const targeting = input.targeting
    ? {
        audiences: input.targeting.audiences,
        classSections: input.targeting.classSections,
      }
    : undefined
  const [row] = await db
    .update(announcements)
    .set({
      title: input.title ?? existing.title,
      body: input.body ?? existing.body,
      targeting: targeting ?? existing.targeting,
      updatedAt: new Date(),
    })
    .where(eq(announcements.id, announcementId))
    .returning()
  await insertSchoolAudit(db, {
    schoolId,
    actorAdminId: adminId,
    action: "announcement.update",
    entityType: "announcement",
    entityId: announcementId,
    afterData: { title: row?.title, targeting: row?.targeting },
    ...audit,
  })
  return toManagementDto(row!)
}

export async function updatePlatformDraft(
  announcementId: string,
  platformAdminId: string,
  input: z.infer<typeof updateAnnouncementSchema> & { schoolMode?: "all_active" | "selected"; schoolIds?: string[] },
  audit: AuditMeta,
) {
  const existing = await loadDraftOrScheduled(announcementId)
  if (existing.scope !== "platform") {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this announcement.")
  }
  const schoolMode = input.schoolMode ?? existing.targeting.schoolMode ?? "selected"
  const schoolIds = input.schoolIds ?? existing.targeting.schoolIds
  if (schoolMode === "selected") {
    await validateSchoolTargetingForPlatform({ schoolMode, schoolIds, audiences: input.targeting?.audiences ?? [] })
  }
  const db = getDb()
  const nextTargeting = {
    schoolMode,
    schoolIds: schoolMode === "selected" ? schoolIds : undefined,
    audiences: input.targeting?.audiences ?? existing.targeting.audiences ?? [],
    classSections: input.targeting?.classSections ?? existing.targeting.classSections,
  }
  const [row] = await db
    .update(announcements)
    .set({
      title: input.title ?? existing.title,
      body: input.body ?? existing.body,
      targeting: nextTargeting,
      updatedAt: new Date(),
    })
    .where(eq(announcements.id, announcementId))
    .returning()
  await insertAudit(db, {
    actorAdminId: platformAdminId,
    action: "announcement.update",
    entityType: "announcement",
    entityId: announcementId,
    afterData: { title: row?.title, targeting: row?.targeting },
    ...audit,
  })
  return toManagementDto(row!)
}

export async function previewRecipients(input: {
  scope: "school" | "platform"
  schoolId?: string | null
  targeting: typeof announcements.$inferSelect.targeting
}) {
  return countAnnouncementRecipients({
    scope: input.scope,
    schoolId: input.schoolId,
    targeting: input.targeting,
  })
}

export async function getManagementAnnouncement(
  scope: "school" | "platform",
  id: string,
  schoolId?: string | null,
) {
  const db = getDb()
  const [row] = await db.select().from(announcements).where(eq(announcements.id, id)).limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The announcement was not found.")
  }
  if (scope === "school" && (row.scope !== "school" || row.schoolId !== schoolId)) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this announcement.")
  }
  if (scope === "platform" && row.scope !== "platform") {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this announcement.")
  }
  const dto = toManagementDto(row)
  if (row.status === "published" || row.status === "archived") {
    const [rc] = await db.execute<{ count: number }>(sql`
      SELECT count(*)::int AS count FROM announcement_recipients WHERE announcement_id = ${id}::uuid
    `)
    dto.recipientCount = Number(rc?.count ?? 0)
  } else {
    dto.recipientCount = await previewRecipients({
      scope: row.scope,
      schoolId: row.schoolId,
      targeting: row.targeting,
    })
  }
  dto.attachments = await listAttachmentsForAnnouncement(id)
  return dto
}

export async function listSchoolManagement(schoolId: string, limit = 50) {
  const db = getDb()
  const rows = await db
    .select()
    .from(announcements)
    .where(eq(announcements.schoolId, schoolId))
    .orderBy(desc(announcements.updatedAt))
    .limit(Math.min(limit, 100))
  return rows.map(toManagementDto)
}

export async function listPlatformManagement(limit = 50) {
  const db = getDb()
  const rows = await db
    .select()
    .from(announcements)
    .where(eq(announcements.scope, "platform"))
    .orderBy(desc(announcements.updatedAt))
    .limit(Math.min(limit, 100))
  return rows.map(toManagementDto)
}

export async function scheduleSchoolAnnouncement(
  schoolId: string,
  announcementId: string,
  adminId: string,
  scheduledPublishAt: Date,
  audit: AuditMeta,
) {
  const row = await loadDraftOrScheduled(announcementId)
  if (row.scope !== "school" || row.schoolId !== schoolId) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this announcement.")
  }
  if (scheduledPublishAt.getTime() <= Date.now()) {
    throw new ApiError(400, "VALIDATION_ERROR", "Scheduled time must be in the future.")
  }
  const db = getDb()
  const [updated] = await db
    .update(announcements)
    .set({ status: "scheduled", scheduledPublishAt, updatedAt: new Date() })
    .where(eq(announcements.id, announcementId))
    .returning()
  await insertSchoolAudit(db, {
    schoolId,
    actorAdminId: adminId,
    action: "announcement.schedule",
    entityType: "announcement",
    entityId: announcementId,
    afterData: { scheduledPublishAt: scheduledPublishAt.toISOString() },
    ...audit,
  })
  return toManagementDto(updated!)
}

export async function schedulePlatformAnnouncement(
  announcementId: string,
  platformAdminId: string,
  scheduledPublishAt: Date,
  audit: AuditMeta,
) {
  const row = await loadDraftOrScheduled(announcementId)
  if (row.scope !== "platform") {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this announcement.")
  }
  if (scheduledPublishAt.getTime() <= Date.now()) {
    throw new ApiError(400, "VALIDATION_ERROR", "Scheduled time must be in the future.")
  }
  const db = getDb()
  const [updated] = await db
    .update(announcements)
    .set({ status: "scheduled", scheduledPublishAt, updatedAt: new Date() })
    .where(eq(announcements.id, announcementId))
    .returning()
  await insertAudit(db, {
    actorAdminId: platformAdminId,
    action: "announcement.schedule",
    entityType: "announcement",
    entityId: announcementId,
    afterData: { scheduledPublishAt: scheduledPublishAt.toISOString() },
    ...audit,
  })
  return toManagementDto(updated!)
}

export async function loadAnnouncementAttachments(announcementId: string) {
  const db = getDb()
  const rows = await db
    .select({ attachment: announcementAttachments, upload: storageUploads })
    .from(announcementAttachments)
    .innerJoin(storageUploads, eq(announcementAttachments.storageUploadId, storageUploads.id))
    .where(and(eq(announcementAttachments.announcementId, announcementId), sql`${announcementAttachments.removedAt} IS NULL`))
    .orderBy(announcementAttachments.sortOrder)
  return rows
}

export async function assertAnnouncementOwnedBySchool(announcementId: string, schoolId: string) {
  const db = getDb()
  const [row] = await db.select().from(announcements).where(eq(announcements.id, announcementId)).limit(1)
  if (!row || row.scope !== "school" || row.schoolId !== schoolId) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this announcement.")
  }
  return row
}

export async function assertAnnouncementPlatform(announcementId: string) {
  const db = getDb()
  const [row] = await db.select().from(announcements).where(eq(announcements.id, announcementId)).limit(1)
  if (!row || row.scope !== "platform") {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this announcement.")
  }
  return row
}

export async function validateClassSectionsForSchool(schoolId: string, classSections?: Array<{ gradeId: string; sectionId: string }>) {
  if (!classSections?.length) {
    return
  }
  const db = getDb()
  const gradeIds = [...new Set(classSections.map((c) => c.gradeId))]
  const sectionIds = [...new Set(classSections.map((c) => c.sectionId))]
  const [{ count: gradeCount }] = await db.execute<{ count: number }>(sql`
    SELECT count(*)::int AS count FROM grades WHERE school_id = ${schoolId}::uuid AND id = ANY(${gradeIds}::uuid[])
  `)
  const [{ count: sectionCount }] = await db.execute<{ count: number }>(sql`
    SELECT count(*)::int AS count FROM sections WHERE school_id = ${schoolId}::uuid AND id = ANY(${sectionIds}::uuid[])
  `)
  if (Number(gradeCount) !== gradeIds.length || Number(sectionCount) !== sectionIds.length) {
    throw new ApiError(400, "VALIDATION_ERROR", "Invalid class or section selection.")
  }
}