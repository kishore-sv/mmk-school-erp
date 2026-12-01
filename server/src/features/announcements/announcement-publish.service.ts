import { and, eq, inArray, sql } from "drizzle-orm"

import { getDb } from "../../db"
import { announcementRecipients, announcements, schools } from "../../db/schema"
import { RealtimeEvents } from "../../realtime/protocol"
import { ApiError } from "../platform/errors"
import { insertAudit } from "../platform/audit/audit.repository"
import { insertSchoolAudit } from "../school/audit"
import { log } from "../../utils/logger"
import { broadcastAnnouncementEvent } from "../realtime/announcements.service"
import {
  createNotificationsTransactional,
  type CreatedRecipientRecord,
} from "../realtime/notifications/notification-create.service"
import { deliverNotificationsAfterCreate } from "../realtime/notifications/deliver-after-create.service"
import { toManagementDto } from "./announcement-dto"
import {
  insertAnnouncementRecipientsBatched,
  resolveAnnouncementRecipients,
} from "./announcement-targeting.service"

type PublishActor =
  | { scope: "school"; schoolId: string; tenantId: string; adminId: string }
  | { scope: "platform"; platformAdminId: string }

type AuditMeta = { ipAddress?: string; userAgent?: string; correlationId?: string }

function publishIdempotencyKey(announcementId: string) {
  return `announcement-publish:${announcementId}`
}

export async function publishAnnouncement(announcementId: string, actor: PublishActor, audit: AuditMeta) {
  const db = getDb()
  const pendingDelivery: CreatedRecipientRecord[] = []

  const result = await db.transaction(async (tx) => {
    const [row] = await tx.select().from(announcements).where(eq(announcements.id, announcementId)).limit(1)
    if (!row) {
      throw new ApiError(404, "NOT_FOUND", "The announcement was not found.")
    }

    if (actor.scope === "school") {
      if (row.scope !== "school" || row.schoolId !== actor.schoolId) {
        throw new ApiError(403, "FORBIDDEN", "You do not have access to this announcement.")
      }
    } else if (row.scope !== "platform") {
      throw new ApiError(403, "FORBIDDEN", "You do not have access to this announcement.")
    }

    if (row.status === "published") {
      return { dto: toManagementDto(row), idempotent: true, pendingDelivery: [] as CreatedRecipientRecord[] }
    }
    if (row.status === "archived") {
      throw new ApiError(400, "INVALID_STATE", "Archived announcements cannot be published.")
    }
    if (row.status === "scheduled" && row.scheduledPublishAt && row.scheduledPublishAt.getTime() > Date.now()) {
      throw new ApiError(400, "INVALID_STATE", "This announcement is scheduled for a future time.")
    }

    const { recipients } = await resolveAnnouncementRecipients({
      scope: row.scope,
      schoolId: row.schoolId,
      targeting: row.targeting,
    })
    if (recipients.length === 0) {
      throw new ApiError(400, "VALIDATION_ERROR", "No recipients match the selected audience.")
    }

    const now = new Date()
    const idempotencyKey = publishIdempotencyKey(announcementId)

    const [updated] = await tx
      .update(announcements)
      .set({
        status: "published",
        publishedAt: now,
        scheduledPublishAt: row.scheduledPublishAt ?? null,
        publishIdempotencyKey: idempotencyKey,
        publishedBySchoolAdminId: actor.scope === "school" ? actor.adminId : row.publishedBySchoolAdminId,
        publishedByPlatformAdminId: actor.scope === "platform" ? actor.platformAdminId : row.publishedByPlatformAdminId,
        updatedAt: now,
      })
      .where(and(eq(announcements.id, announcementId), sql`${announcements.status} IN ('draft', 'scheduled')`))
      .returning()

    if (!updated) {
      const [current] = await tx.select().from(announcements).where(eq(announcements.id, announcementId)).limit(1)
      if (current?.status === "published") {
        return { dto: toManagementDto(current), idempotent: true, pendingDelivery: [] as CreatedRecipientRecord[] }
      }
      throw new ApiError(400, "INVALID_STATE", "The announcement could not be published.")
    }

    await insertAnnouncementRecipientsBatched(tx, announcementId, recipients)

    const recipientsBySchool = new Map<string, typeof recipients>()
    for (const recipient of recipients) {
      const bucket = recipientsBySchool.get(recipient.schoolId) ?? []
      bucket.push(recipient)
      recipientsBySchool.set(recipient.schoolId, bucket)
    }

    let linkedNotificationId: string | null = null
    let anyNewNotification = false

    for (const [schoolId, schoolRecipients] of recipientsBySchool) {
      const tenantId = schoolRecipients[0]!.tenantId
      const schoolIdempotencyKey =
        recipientsBySchool.size === 1 ? idempotencyKey : `${idempotencyKey}:${schoolId}`

      const notification = await createNotificationsTransactional(
        {
          type: "ANNOUNCEMENT_PUBLISHED",
          variables: { announcementTitle: row.title, announcementId },
          actionParams: { announcementId },
          recipients: schoolRecipients.map((r) => ({ kind: r.kind, recipientId: r.recipientId })),
          schoolId,
          tenantId,
          sourceModule: "announcements",
          sourceEntityId: announcementId,
          idempotencyKey: schoolIdempotencyKey,
        },
        tx,
      )

      if (!linkedNotificationId) {
        linkedNotificationId = notification.notificationId
      }
      if (!notification.idempotent) {
        anyNewNotification = true
        pendingDelivery.push(...notification.recipients)
      }
    }

    if (linkedNotificationId) {
      await tx
        .update(announcements)
        .set({ notificationId: linkedNotificationId })
        .where(eq(announcements.id, announcementId))
    }

    if (actor.scope === "school") {
      await insertSchoolAudit(tx, {
        schoolId: actor.schoolId,
        actorAdminId: actor.adminId,
        action: "announcement.publish",
        entityType: "announcement",
        entityId: announcementId,
        afterData: { recipientCount: recipients.length, idempotent: !anyNewNotification },
        ...audit,
      })
    } else {
      await insertAudit(tx, {
        actorAdminId: actor.platformAdminId,
        action: "announcement.publish",
        entityType: "announcement",
        entityId: announcementId,
        afterData: { recipientCount: recipients.length, idempotent: !anyNewNotification },
        ...audit,
      })
    }

    const schoolIds = [...new Set(recipients.map((r) => r.schoolId))]
    const schoolRows =
      schoolIds.length > 0
        ? await tx.select({ id: schools.id, tenantId: schools.tenantId }).from(schools).where(inArray(schools.id, schoolIds))
        : []
    const tenantBySchool = new Map(schoolRows.map((s) => [s.id, s.tenantId]))

    for (const schoolId of schoolIds) {
      const tenantId = tenantBySchool.get(schoolId)
      if (tenantId) {
        await broadcastAnnouncementEvent(schoolId, tenantId, updated!, RealtimeEvents.announcementNew)
      }
    }

    return {
      dto: toManagementDto(updated!),
      idempotent: !anyNewNotification,
      pendingDelivery,
    }
  })

  if (result.pendingDelivery.length > 0) {
    await deliverNotificationsAfterCreate(result.pendingDelivery)
  }

  return { dto: result.dto, idempotent: result.idempotent }
}

export async function archiveAnnouncement(
  announcementId: string,
  actor: PublishActor,
  audit: AuditMeta,
) {
  const db = getDb()
  const [row] = await db.select().from(announcements).where(eq(announcements.id, announcementId)).limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The announcement was not found.")
  }
  if (actor.scope === "school" && (row.scope !== "school" || row.schoolId !== actor.schoolId)) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this announcement.")
  }
  if (actor.scope === "platform" && row.scope !== "platform") {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this announcement.")
  }
  if (row.status === "archived") {
    return toManagementDto(row)
  }

  const now = new Date()
  const [updated] = await db
    .update(announcements)
    .set({ status: "archived", archivedAt: now, updatedAt: now })
    .where(eq(announcements.id, announcementId))
    .returning()

  if (actor.scope === "school") {
    await insertSchoolAudit(db, {
      schoolId: actor.schoolId,
      actorAdminId: actor.adminId,
      action: "announcement.archive",
      entityType: "announcement",
      entityId: announcementId,
      ...audit,
    })
    if (row.schoolId && row.tenantId) {
      await broadcastAnnouncementEvent(row.schoolId, row.tenantId, updated!, RealtimeEvents.announcementArchived)
    }
  } else {
    await insertAudit(db, {
      actorAdminId: actor.platformAdminId,
      action: "announcement.archive",
      entityType: "announcement",
      entityId: announcementId,
      ...audit,
    })
    const schoolIds = await db
      .select({
        schoolId: announcementRecipients.schoolId,
        tenantId: announcementRecipients.tenantId,
      })
      .from(announcementRecipients)
      .where(eq(announcementRecipients.announcementId, announcementId))
      .groupBy(announcementRecipients.schoolId, announcementRecipients.tenantId)
    for (const entry of schoolIds) {
      await broadcastAnnouncementEvent(entry.schoolId, entry.tenantId, updated!, RealtimeEvents.announcementArchived)
    }
  }

  return toManagementDto(updated!)
}

async function claimDueScheduledAnnouncementIds(limit: number): Promise<string[]> {
  const db = getDb()
  return db.transaction(async (tx) => {
    const rows = await tx.execute<{ id: string }>(sql`
      SELECT id
      FROM announcements
      WHERE status = 'scheduled'
        AND scheduled_publish_at IS NOT NULL
        AND scheduled_publish_at <= now()
      ORDER BY scheduled_publish_at ASC
      FOR UPDATE SKIP LOCKED
      LIMIT ${limit}
    `)
    return rows.map((row) => row.id)
  })
}

export async function processDueScheduledAnnouncements(): Promise<number> {
  const db = getDb()
  const ids = await claimDueScheduledAnnouncementIds(20)

  let processed = 0
  for (const announcementId of ids) {
    try {
      const [full] = await db.select().from(announcements).where(eq(announcements.id, announcementId)).limit(1)
      if (!full || full.status !== "scheduled") {
        continue
      }
      if (full.scope === "school" && full.schoolId && full.tenantId) {
        const adminId = full.createdBySchoolAdminId ?? full.publishedBySchoolAdminId
        if (!adminId) {
          continue
        }
        await publishAnnouncement(
          announcementId,
          {
            scope: "school",
            schoolId: full.schoolId,
            tenantId: full.tenantId,
            adminId,
          },
          { correlationId: "announcement-scheduler" },
        )
      } else if (full.scope === "platform") {
        const platformAdminId = full.createdByPlatformAdminId ?? full.publishedByPlatformAdminId
        if (!platformAdminId) {
          continue
        }
        await publishAnnouncement(
          announcementId,
          {
            scope: "platform",
            platformAdminId,
          },
          { correlationId: "announcement-scheduler" },
        )
      }
      processed += 1
    } catch (error) {
      if (error instanceof ApiError && (error.code === "INVALID_STATE" || error.code === "NOT_FOUND")) {
        continue
      }
      log("warn", "scheduled announcement publish failed", {
        announcementId,
        error: error instanceof Error ? error.message : "unknown",
        code: error instanceof ApiError ? error.code : undefined,
      })
    }
  }
  return processed
}