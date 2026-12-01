import { and, eq, inArray, sql } from "drizzle-orm"

import { env } from "../../../config"
import { getDb } from "../../../db"
import { notificationDeliveries, notificationRecipients, notifications } from "../../../db/schema"
import { RealtimeEvents } from "../../../realtime/protocol"
import { emitToRecipient, emitUnreadCount, getRealtimeServer } from "../realtime.emit"
import type { RecipientKind } from "../recipient"
import { toNotificationDto } from "./notification-dto"
import { NotificationOutboxEventTypes } from "./notification-outbox-contract"
import * as unread from "../notifications.service"
import { completeOutboxRow, failOutboxRow, type ClaimedOutboxRow } from "./outbox-claim"
import { readDeliveryAckState, waitForSharedDeliveryAck } from "./delivery-ack-coordination"

const FINAL_IN_APP = ["sent", "acknowledged"] as const

async function loadDeliveryContext(recipientRowId: string) {
  const db = getDb()
  const [row] = await db
    .select({
      notification: notifications,
      recipient: notificationRecipients,
    })
    .from(notificationRecipients)
    .innerJoin(notifications, eq(notificationRecipients.notificationId, notifications.id))
    .where(eq(notificationRecipients.id, recipientRowId))
    .limit(1)
  return row ?? null
}

export async function processInAppOutboxRow(
  row: ClaimedOutboxRow,
  options?: { skipAckWait?: boolean },
): Promise<void> {
  const recipientRowId = row.notificationRecipientId
  const ctx = await loadDeliveryContext(recipientRowId)
  if (!ctx) {
    await failOutboxRow({
      id: row.id,
      error: "Recipient context not found.",
      attemptCount: row.attemptCount,
      dead: row.attemptCount >= env.NOTIFICATION_OUTBOX_MAX_ATTEMPTS,
    })
    return
  }

  const db = getDb()
  const [delivery] = await db
    .select()
    .from(notificationDeliveries)
    .where(
      and(
        eq(notificationDeliveries.notificationRecipientId, recipientRowId),
        eq(notificationDeliveries.channel, "in_app"),
      ),
    )
    .limit(1)

  if (delivery && FINAL_IN_APP.includes(delivery.status as (typeof FINAL_IN_APP)[number])) {
    await completeOutboxRow(row.id)
    return
  }

  const kind = ctx.recipient.recipientKind as RecipientKind
  const dto = toNotificationDto(ctx.notification, ctx.recipient)

  const io = getRealtimeServer()
  if (!io) {
    await db
      .update(notificationDeliveries)
      .set({
        status: "queued",
        errorCode: "SOCKET_IO_UNAVAILABLE",
        lastAttemptedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(notificationDeliveries.notificationRecipientId, recipientRowId),
          eq(notificationDeliveries.channel, "in_app"),
          sql`${notificationDeliveries.status} NOT IN ('sent', 'acknowledged')`,
        ),
      )
    await failOutboxRow({
      id: row.id,
      error: "Socket.IO server unavailable.",
      attemptCount: row.attemptCount,
      dead: false,
    })
    return
  }

  await db
    .update(notificationDeliveries)
    .set({ status: "processing", lastAttemptedAt: new Date(), updatedAt: new Date() })
    .where(
      and(
        eq(notificationDeliveries.notificationRecipientId, recipientRowId),
        eq(notificationDeliveries.channel, "in_app"),
        sql`${notificationDeliveries.status} NOT IN ('sent', 'acknowledged')`,
      ),
    )

  const schoolId = ctx.notification.schoolId
  emitToRecipient({
    kind,
    recipientId: ctx.recipient.recipientId,
    schoolId,
    tenantId: ctx.notification.tenantId,
    event: RealtimeEvents.notificationNew,
    payload: dto,
  })
  const count = await unread.unreadCount({
    kind,
    recipientId: ctx.recipient.recipientId,
    schoolId,
  })
  emitUnreadCount(kind, ctx.recipient.recipientId, schoolId, count, ctx.notification.tenantId)

  const now = new Date()
  let acked = false
  if (options?.skipAckWait) {
    acked = false
  } else {
    const ackTimeout = env.NOTIFICATION_DELIVERY_ACK_TIMEOUT_MS
    acked = await waitForSharedDeliveryAck(recipientRowId, ackTimeout)
    if (!acked) {
      const [fresh] = await db
        .select({ status: notificationDeliveries.status })
        .from(notificationDeliveries)
        .where(
          and(
            eq(notificationDeliveries.notificationRecipientId, recipientRowId),
            eq(notificationDeliveries.channel, "in_app"),
          ),
        )
        .limit(1)
      acked = fresh?.status === "acknowledged" || (await readDeliveryAckState(recipientRowId)) === "acked"
    }
  }

  await db
    .update(notificationDeliveries)
    .set({
      status: acked ? "acknowledged" : "sent",
      deliveredAt: now,
      lastAttemptedAt: now,
      updatedAt: now,
      errorCode: acked ? null : "ACK_TIMEOUT",
    })
    .where(
      and(
        eq(notificationDeliveries.notificationRecipientId, recipientRowId),
        eq(notificationDeliveries.channel, "in_app"),
        inArray(notificationDeliveries.status, ["processing", "queued"]),
      ),
    )

  await completeOutboxRow(row.id)
}

export const inAppOutboxEventType = NotificationOutboxEventTypes.inAppDeliver