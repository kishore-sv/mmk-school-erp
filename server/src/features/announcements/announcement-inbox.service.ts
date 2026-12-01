import { and, desc, eq, isNull, lt, sql } from "drizzle-orm"

import { getDb } from "../../db"
import { announcementRecipients, announcements } from "../../db/schema"
import { ApiError } from "../platform/errors"
import type { RecipientKind } from "../realtime/recipient"
import { emitSchoolAnnouncements } from "../realtime/realtime.emit"
import { RealtimeEvents } from "../../realtime/protocol"
import { attachmentCountsForAnnouncements, listAttachmentsForAnnouncement } from "./announcement-attachments.service"
import { toInboxDto } from "./announcement-dto"
import { resolveFromName, resolveInboxFooter } from "./announcement-footer.service"
import { syncNotificationsReadForAnnouncementInbox } from "./announcement-notification-sync"

export async function listInbox(input: {
  kind: RecipientKind
  recipientId: string
  schoolId: string
  cursor?: string | null
  limit?: number
}) {
  const db = getDb()
  const limit = Math.min(input.limit ?? 30, 100)
  const conditions = [
    eq(announcementRecipients.recipientKind, input.kind),
    eq(announcementRecipients.recipientId, input.recipientId),
    eq(announcementRecipients.schoolId, input.schoolId),
    eq(announcements.status, "published"),
    sql`${announcements.publishedAt} IS NOT NULL AND ${announcements.publishedAt} <= now()`,
  ]
  if (input.cursor) {
    conditions.push(lt(announcementRecipients.createdAt, new Date(input.cursor)))
  }

  const rows = await db
    .select({ recipient: announcementRecipients, announcement: announcements })
    .from(announcementRecipients)
    .innerJoin(announcements, eq(announcementRecipients.announcementId, announcements.id))
    .where(and(...conditions))
    .orderBy(desc(announcementRecipients.createdAt))
    .limit(limit + 1)

  const items = await Promise.all(
    rows.slice(0, limit).map(async (row) => {
      const fromName = await resolveFromName(row.announcement.scope, row.announcement.schoolId)
      return toInboxDto(row.recipient, row.announcement, fromName)
    }),
  )
  const counts = await attachmentCountsForAnnouncements(items.map((item) => item.announcementId))
  for (const item of items) {
    const count = counts.get(item.announcementId) ?? 0
    if (count > 0) {
      item.attachmentCount = count
    }
  }
  const nextCursor = rows.length > limit ? items[items.length - 1]?.createdAt ?? null : null
  return { items, nextCursor }
}

export async function inboxUnreadCount(kind: RecipientKind, recipientId: string, schoolId: string) {
  const db = getDb()
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(announcementRecipients)
    .innerJoin(announcements, eq(announcementRecipients.announcementId, announcements.id))
    .where(
      and(
        eq(announcementRecipients.recipientKind, kind),
        eq(announcementRecipients.recipientId, recipientId),
        eq(announcementRecipients.schoolId, schoolId),
        isNull(announcementRecipients.readAt),
        eq(announcements.status, "published"),
        sql`${announcements.publishedAt} IS NOT NULL AND ${announcements.publishedAt} <= now()`,
      ),
    )
  return row?.count ?? 0
}

export async function getInboxItem(
  inboxId: string,
  kind: RecipientKind,
  recipientId: string,
  schoolId: string,
) {
  const db = getDb()
  const [row] = await db
    .select({ recipient: announcementRecipients, announcement: announcements })
    .from(announcementRecipients)
    .innerJoin(announcements, eq(announcementRecipients.announcementId, announcements.id))
    .where(
      and(
        eq(announcementRecipients.id, inboxId),
        eq(announcementRecipients.recipientKind, kind),
        eq(announcementRecipients.recipientId, recipientId),
        eq(announcementRecipients.schoolId, schoolId),
        eq(announcements.status, "published"),
      ),
    )
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The announcement was not found.")
  }
  const fromName = await resolveFromName(row.announcement.scope, row.announcement.schoolId)
  const item = toInboxDto(row.recipient, row.announcement, fromName)
  const attachments = await listAttachmentsForAnnouncement(row.announcement.id)
  if (attachments.length > 0) {
    item.attachments = attachments
    item.attachmentCount = attachments.length
  }
  const footerSchoolId =
    row.announcement.scope === "school" ? row.announcement.schoolId : row.recipient.schoolId
  const footer = await resolveInboxFooter(row.announcement.scope, footerSchoolId)
  if (footer) {
    item.footer = footer
  }
  return item
}

export async function markInboxRead(
  inboxId: string,
  kind: RecipientKind,
  recipientId: string,
  schoolId: string,
  tenantId: string,
) {
  const db = getDb()
  const now = new Date()
  const [row] = await db
    .update(announcementRecipients)
    .set({ readAt: now })
    .where(
      and(
        eq(announcementRecipients.id, inboxId),
        eq(announcementRecipients.recipientKind, kind),
        eq(announcementRecipients.recipientId, recipientId),
        eq(announcementRecipients.schoolId, schoolId),
        isNull(announcementRecipients.readAt),
      ),
    )
    .returning()
  const announcementId =
    row?.announcementId ??
    (
      await db
        .select({ announcementId: announcementRecipients.announcementId })
        .from(announcementRecipients)
        .where(
          and(
            eq(announcementRecipients.id, inboxId),
            eq(announcementRecipients.recipientKind, kind),
            eq(announcementRecipients.recipientId, recipientId),
            eq(announcementRecipients.schoolId, schoolId),
          ),
        )
        .limit(1)
    )[0]?.announcementId

  if (!announcementId) {
    return null
  }

  await syncNotificationsReadForAnnouncementInbox({
    kind,
    recipientId,
    schoolId,
    tenantId,
    announcementId,
  })

  if (row) {
    emitSchoolAnnouncements(
      schoolId,
      RealtimeEvents.announcementUpdated,
      { inboxId, announcementId: row.announcementId, readAt: now.toISOString() },
      tenantId,
    )
    return row
  }
  const [existing] = await db
    .select()
    .from(announcementRecipients)
    .where(
      and(
        eq(announcementRecipients.id, inboxId),
        eq(announcementRecipients.recipientKind, kind),
        eq(announcementRecipients.recipientId, recipientId),
        eq(announcementRecipients.schoolId, schoolId),
      ),
    )
    .limit(1)
  return existing ?? null
}

export async function markAllInboxRead(kind: RecipientKind, recipientId: string, schoolId: string, tenantId: string) {
  const db = getDb()
  const now = new Date()
  const updated = await db
    .update(announcementRecipients)
    .set({ readAt: now })
    .where(
      and(
        eq(announcementRecipients.recipientKind, kind),
        eq(announcementRecipients.recipientId, recipientId),
        eq(announcementRecipients.schoolId, schoolId),
        isNull(announcementRecipients.readAt),
      ),
    )
    .returning({ id: announcementRecipients.id })
  if (updated.length === 0) {
    return { readAt: now.toISOString() }
  }
  emitSchoolAnnouncements(schoolId, RealtimeEvents.announcementUpdated, { allRead: true, readAt: now.toISOString() }, tenantId)
  await syncNotificationsReadForAnnouncementInbox({
    kind,
    recipientId,
    schoolId,
    tenantId,
  })
  return { readAt: now.toISOString() }
}