import { and, desc, eq, gt, inArray, isNotNull, isNull, or, sql } from "drizzle-orm"
import { randomUUID } from "node:crypto"

import { getDb } from "../../db"
import { notificationRecipients, notifications } from "../../db/schema"
import type { NotificationDto } from "../../realtime/protocol"
import { RealtimeEvents } from "../../realtime/protocol"
import { emitToRecipient, emitUnreadCount } from "./realtime.emit"
import type { RecipientKind } from "./recipient"
import { enqueuePushForNotification } from "./push-dispatch"
import { createNotificationsTransactional } from "./notifications/notification-create.service"
import { toNotificationDto } from "./notifications/notification-dto"
import type { NotificationTypeKey } from "./notifications/notification-registry"
import { notificationOutbox } from "../../db/schema"

export type NotificationReadFilter = "all" | "read" | "unread"

export async function listNotifications(input: {
  kind: RecipientKind
  recipientId: string
  schoolId?: string | null
  limit?: number
  cursor?: string | null
  since?: string | null
  read?: NotificationReadFilter
}) {
  const db = getDb()
  const limit = Math.min(input.limit ?? 30, 100)
  const conditions = [
    eq(notificationRecipients.recipientKind, input.kind),
    eq(notificationRecipients.recipientId, input.recipientId),
  ]
  if (input.schoolId) {
    conditions.push(eq(notifications.schoolId, input.schoolId))
  }
  if (input.cursor) {
    conditions.push(sql`${notifications.createdAt} < ${new Date(input.cursor)}`)
  }
  if (input.since) {
    const since = new Date(input.since)
    conditions.push(
      or(gt(notifications.createdAt, since), gt(notificationRecipients.readAt, since))!,
    )
  }
  if (input.read === "unread") {
    conditions.push(isNull(notificationRecipients.readAt))
  } else if (input.read === "read") {
    conditions.push(isNotNull(notificationRecipients.readAt))
  }
  const rows = await db
    .select({
      notification: notifications,
      recipient: notificationRecipients,
    })
    .from(notificationRecipients)
    .innerJoin(notifications, eq(notificationRecipients.notificationId, notifications.id))
    .where(and(...conditions))
    .orderBy(desc(notifications.createdAt))
    .limit(limit)
  return {
    items: rows.map((row) => toNotificationDto(row.notification, row.recipient)),
    nextCursor: rows.length === limit ? rows[rows.length - 1]?.notification.createdAt.toISOString() ?? null : null,
  }
}

export async function unreadCount(input: {
  kind: RecipientKind
  recipientId: string
  schoolId?: string | null
}): Promise<number> {
  const db = getDb()
  const conditions = [
    eq(notificationRecipients.recipientKind, input.kind),
    eq(notificationRecipients.recipientId, input.recipientId),
    isNull(notificationRecipients.readAt),
  ]
  if (input.schoolId) {
    conditions.push(eq(notifications.schoolId, input.schoolId))
  }
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(notificationRecipients)
    .innerJoin(notifications, eq(notificationRecipients.notificationId, notifications.id))
    .where(and(...conditions))
  return row?.count ?? 0
}

async function loadRecipientNotification(input: {
  kind: RecipientKind
  recipientId: string
  notificationId: string
  schoolId?: string | null
}) {
  const db = getDb()
  const conditions = [
    eq(notificationRecipients.id, input.notificationId),
    eq(notificationRecipients.recipientKind, input.kind),
    eq(notificationRecipients.recipientId, input.recipientId),
  ]
  if (input.schoolId) {
    conditions.push(eq(notifications.schoolId, input.schoolId))
  }
  const [row] = await db
    .select({
      notification: notifications,
      recipient: notificationRecipients,
    })
    .from(notificationRecipients)
    .innerJoin(notifications, eq(notificationRecipients.notificationId, notifications.id))
    .where(and(...conditions))
    .limit(1)
  return row ?? null
}

export async function markRead(input: {
  kind: RecipientKind
  recipientId: string
  notificationId: string
  schoolId?: string | null
}) {
  const db = getDb()
  const now = new Date()
  const existing = await loadRecipientNotification(input)
  if (!existing) {
    return null
  }
  const [recipient] = await db
    .update(notificationRecipients)
    .set({ readAt: now })
    .where(
      and(
        eq(notificationRecipients.id, input.notificationId),
        eq(notificationRecipients.recipientKind, input.kind),
        eq(notificationRecipients.recipientId, input.recipientId),
      ),
    )
    .returning()
  if (!recipient) {
    return null
  }
  const count = await unreadCount(input)
  emitUnreadCount(
    input.kind,
    input.recipientId,
    input.schoolId ?? null,
    count,
    existing.notification.tenantId,
  )
  emitToRecipient({
    kind: input.kind,
    recipientId: input.recipientId,
    schoolId: input.schoolId,
    tenantId: existing.notification.tenantId,
    event: RealtimeEvents.notificationRead,
    payload: { notificationId: recipient.id, readAt: now.toISOString() },
  })
  return toNotificationDto(existing.notification, { ...existing.recipient, readAt: now })
}

export async function markAllRead(input: {
  kind: RecipientKind
  recipientId: string
  schoolId?: string | null
}) {
  const db = getDb()
  const now = new Date()
  if (input.schoolId) {
    const ids = await db
      .select({ id: notificationRecipients.id })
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
    if (ids.length > 0) {
      await db
        .update(notificationRecipients)
        .set({ readAt: now })
        .where(inArray(notificationRecipients.id, ids.map((row) => row.id)))
    }
  } else {
    await db
      .update(notificationRecipients)
      .set({ readAt: now })
      .where(
        and(
          eq(notificationRecipients.recipientKind, input.kind),
          eq(notificationRecipients.recipientId, input.recipientId),
          isNull(notificationRecipients.readAt),
        ),
      )
  }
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
  type?: NotificationTypeKey
  variables?: Record<string, string>
  idempotencyKey?: string
}) {
  const notificationType: NotificationTypeKey = input.type ?? "CUSTOM"
  const variables =
    input.variables ??
    (notificationType === "CUSTOM" ? { title: input.title, body: input.body } : { title: input.title, body: input.body })

  const created = await createNotificationsTransactional({
    type: notificationType,
    variables,
    recipients: [{ kind: input.kind, recipientId: input.recipientId }],
    schoolId: input.schoolId,
    tenantId: input.tenantId,
    metadata: input.metadata,
    idempotencyKey: input.idempotencyKey,
    sourceModule: "realtime",
  })

  const recipient = created.recipients[0]
  if (!recipient) {
    throw new Error("Notification recipient missing after create.")
  }

  const row = await loadRecipientNotification({
    kind: input.kind,
    recipientId: input.recipientId,
    notificationId: recipient.recipientRowId,
    schoolId: input.schoolId,
  })
  if (!row) {
    throw new Error("Notification could not be loaded after create.")
  }

  const dto = toNotificationDto(row.notification, row.recipient)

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

  const db = getDb()
  const now = new Date()
  await db
    .update(notificationOutbox)
    .set({ status: "completed", processedAt: now })
    .where(
      and(
        eq(notificationOutbox.notificationRecipientId, recipient.recipientRowId),
        eq(notificationOutbox.eventType, "notification.in_app.deliver"),
      ),
    )
  if (input.enqueuePush) {
    await enqueuePushForNotification(
      recipient.recipientRowId,
      input.kind,
      input.recipientId,
      input.schoolId ?? null,
      dto,
    )
    await db
      .update(notificationOutbox)
      .set({ status: "completed", processedAt: now })
      .where(
        and(
          eq(notificationOutbox.notificationRecipientId, recipient.recipientRowId),
          eq(notificationOutbox.eventType, "notification.push.enqueue"),
        ),
      )
  }

  return dto
}

export async function createTypedNotification(input: {
  type: NotificationTypeKey
  variables: Record<string, string>
  recipients: Array<{ kind: RecipientKind; recipientId: string }>
  schoolId?: string | null
  tenantId?: string | null
  metadata?: Record<string, unknown>
  actionParams?: Record<string, unknown>
  sourceModule?: string
  sourceEntityId?: string
  idempotencyKey?: string
}) {
  return createNotificationsTransactional(input)
}

export function newIdempotencyKey(): string {
  return randomUUID()
}