import { and, eq, inArray, isNull, sql } from "drizzle-orm"

import { getDb } from "../../db"
import { announcementRecipients, notificationRecipients, notifications } from "../../db/schema"
import { RealtimeEvents } from "../../realtime/protocol"
import type { RecipientKind } from "../realtime/recipient"
import { emitSchoolAnnouncements, emitUnreadCount } from "../realtime/realtime.emit"

/**
 * When an announcement inbox row is read, clear matching ANNOUNCEMENT_PUBLISHED notification rows.
 */
export async function syncNotificationsReadForAnnouncementInbox(input: {
  kind: RecipientKind
  recipientId: string
  schoolId: string
  tenantId: string
  announcementId?: string
}) {
  const db = getDb()
  const now = new Date()
  const conditions = [
    eq(notificationRecipients.recipientKind, input.kind),
    eq(notificationRecipients.recipientId, input.recipientId),
    isNull(notificationRecipients.readAt),
    eq(notifications.sourceModule, "announcements"),
    eq(notifications.schoolId, input.schoolId),
  ]
  if (input.announcementId) {
    conditions.push(eq(notifications.sourceEntityId, input.announcementId))
  }
  const rows = await db
    .select({ id: notificationRecipients.id })
    .from(notificationRecipients)
    .innerJoin(notifications, eq(notificationRecipients.notificationId, notifications.id))
    .where(and(...conditions))
  if (rows.length === 0) {
    return
  }
  await db
    .update(notificationRecipients)
    .set({ readAt: now })
    .where(inArray(notificationRecipients.id, rows.map((row) => row.id)))
  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(notificationRecipients)
    .innerJoin(notifications, eq(notificationRecipients.notificationId, notifications.id))
    .where(
      and(
        eq(notificationRecipients.recipientKind, input.kind),
        eq(notificationRecipients.recipientId, input.recipientId),
        isNull(notificationRecipients.readAt),
        eq(notifications.schoolId, input.schoolId),
      ),
    )
  emitUnreadCount(input.kind, input.recipientId, input.schoolId, countRow?.count ?? 0, input.tenantId)
}

/**
 * When a notification for an announcement is read, mark the matching announcement inbox row read.
 */
export async function syncAnnouncementInboxReadForNotification(input: {
  kind: RecipientKind
  recipientId: string
  schoolId: string
  tenantId: string
  announcementId: string
}) {
  const db = getDb()
  const now = new Date()
  const [row] = await db
    .update(announcementRecipients)
    .set({ readAt: now })
    .where(
      and(
        eq(announcementRecipients.announcementId, input.announcementId),
        eq(announcementRecipients.recipientKind, input.kind),
        eq(announcementRecipients.recipientId, input.recipientId),
        eq(announcementRecipients.schoolId, input.schoolId),
        isNull(announcementRecipients.readAt),
      ),
    )
    .returning({ announcementId: announcementRecipients.announcementId })
  if (!row) {
    return
  }
  emitSchoolAnnouncements(
    input.schoolId,
    RealtimeEvents.announcementUpdated,
    { announcementId: input.announcementId, readAt: now.toISOString() },
    input.tenantId,
  )
}

export async function syncAllAnnouncementInboxReadForRecipient(input: {
  kind: RecipientKind
  recipientId: string
  schoolId: string
  tenantId: string
}) {
  const db = getDb()
  const now = new Date()
  await db
    .update(announcementRecipients)
    .set({ readAt: now })
    .where(
      and(
        eq(announcementRecipients.recipientKind, input.kind),
        eq(announcementRecipients.recipientId, input.recipientId),
        eq(announcementRecipients.schoolId, input.schoolId),
        isNull(announcementRecipients.readAt),
      ),
    )
  emitSchoolAnnouncements(
    input.schoolId,
    RealtimeEvents.announcementUpdated,
    { allRead: true, readAt: now.toISOString() },
    input.tenantId,
  )
}