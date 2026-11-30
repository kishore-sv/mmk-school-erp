import { and, desc, eq, isNull, sql } from "drizzle-orm"
import { randomUUID } from "node:crypto"

import { getDb } from "../../db"
import { inAppNotifications } from "../../db/schema"
import type { NotificationDto } from "../../realtime/protocol"
import { RealtimeEvents } from "../../realtime/protocol"
import { emitToRecipient, emitUnreadCount } from "./realtime.emit"
import type { RecipientKind } from "./recipient"
import { enqueuePushForNotification } from "./push-dispatch"

function toDto(row: typeof inAppNotifications.$inferSelect): NotificationDto {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    readAt: row.readAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    metadata: row.metadata ?? {},
  }
}

export async function listNotifications(input: {
  kind: RecipientKind
  recipientId: string
  schoolId?: string | null
  limit?: number
  cursor?: string | null
}) {
  const db = getDb()
  const limit = Math.min(input.limit ?? 30, 100)
  const conditions = [
    eq(inAppNotifications.recipientKind, input.kind),
    eq(inAppNotifications.recipientId, input.recipientId),
  ]
  if (input.schoolId) {
    conditions.push(eq(inAppNotifications.schoolId, input.schoolId))
  }
  if (input.cursor) {
    conditions.push(sql`${inAppNotifications.createdAt} < ${new Date(input.cursor)}`)
  }
  const rows = await db
    .select()
    .from(inAppNotifications)
    .where(and(...conditions))
    .orderBy(desc(inAppNotifications.createdAt))
    .limit(limit)
  return {
    items: rows.map(toDto),
    nextCursor: rows.length === limit ? rows[rows.length - 1]?.createdAt.toISOString() ?? null : null,
  }
}

export async function unreadCount(input: {
  kind: RecipientKind
  recipientId: string
  schoolId?: string | null
}): Promise<number> {
  const db = getDb()
  const conditions = [
    eq(inAppNotifications.recipientKind, input.kind),
    eq(inAppNotifications.recipientId, input.recipientId),
    isNull(inAppNotifications.readAt),
  ]
  if (input.schoolId) {
    conditions.push(eq(inAppNotifications.schoolId, input.schoolId))
  }
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(inAppNotifications)
    .where(and(...conditions))
  return row?.count ?? 0
}

export async function markRead(input: {
  kind: RecipientKind
  recipientId: string
  notificationId: string
  schoolId?: string | null
}) {
  const db = getDb()
  const now = new Date()
  const conditions = [
    eq(inAppNotifications.id, input.notificationId),
    eq(inAppNotifications.recipientKind, input.kind),
    eq(inAppNotifications.recipientId, input.recipientId),
  ]
  if (input.schoolId) {
    conditions.push(eq(inAppNotifications.schoolId, input.schoolId))
  }
  const [row] = await db
    .update(inAppNotifications)
    .set({ readAt: now })
    .where(and(...conditions))
    .returning()
  if (!row) {
    return null
  }
  const count = await unreadCount(input)
  emitUnreadCount(input.kind, input.recipientId, input.schoolId ?? null, count, row.tenantId)
  emitToRecipient({
    kind: input.kind,
    recipientId: input.recipientId,
    schoolId: input.schoolId,
    tenantId: row.tenantId,
    event: RealtimeEvents.notificationRead,
    payload: { notificationId: row.id, readAt: now.toISOString() },
  })
  return toDto(row)
}

export async function markAllRead(input: {
  kind: RecipientKind
  recipientId: string
  schoolId?: string | null
}) {
  const db = getDb()
  const now = new Date()
  const conditions = [
    eq(inAppNotifications.recipientKind, input.kind),
    eq(inAppNotifications.recipientId, input.recipientId),
    isNull(inAppNotifications.readAt),
  ]
  if (input.schoolId) {
    conditions.push(eq(inAppNotifications.schoolId, input.schoolId))
  }
  await db.update(inAppNotifications).set({ readAt: now }).where(and(...conditions))
  emitUnreadCount(input.kind, input.recipientId, input.schoolId ?? null, 0)
  return { readAt: now.toISOString() }
}

/** Foundation API for future notification triggers; not wired to business rules in this task. */
export async function persistAndDeliverNotification(input: {
  kind: RecipientKind
  recipientId: string
  schoolId?: string | null
  tenantId?: string | null
  title: string
  body: string
  metadata?: Record<string, unknown>
  enqueuePush?: boolean
}) {
  const db = getDb()
  const [row] = await db
    .insert(inAppNotifications)
    .values({
      schoolId: input.schoolId ?? null,
      tenantId: input.tenantId ?? null,
      recipientKind: input.kind,
      recipientId: input.recipientId,
      title: input.title,
      body: input.body,
      metadata: input.metadata ?? {},
    })
    .returning()
  if (!row) {
    throw new Error("Notification insert failed.")
  }
  const dto = toDto(row)
  emitToRecipient({
    kind: input.kind,
    recipientId: input.recipientId,
    schoolId: input.schoolId,
    tenantId: input.tenantId,
    event: RealtimeEvents.notificationNew,
    payload: dto,
  })
  const count = await unreadCount({
    kind: input.kind,
    recipientId: input.recipientId,
    schoolId: input.schoolId,
  })
  emitUnreadCount(input.kind, input.recipientId, input.schoolId ?? null, count, input.tenantId)
  if (input.enqueuePush) {
    await enqueuePushForNotification(row.id, input.kind, input.recipientId, input.schoolId ?? null, dto)
  }
  return dto
}

export function newIdempotencyKey(): string {
  return randomUUID()
}