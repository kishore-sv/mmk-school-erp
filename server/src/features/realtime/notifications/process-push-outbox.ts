import { and, eq, sql } from "drizzle-orm"

import { env } from "../../../config"
import { getDb } from "../../../db"
import { notificationDeliveries, notificationRecipients, notifications, pushDeliveryJobs } from "../../../db/schema"
import { listPresentDeviceIds } from "../../../realtime/presence/redis-presence"
import type { RecipientKind } from "../recipient"
import { enqueuePushForNotification } from "../push-dispatch"
import { toNotificationDto } from "./notification-dto"
import { completeOutboxRow, failOutboxRow, type ClaimedOutboxRow } from "./outbox-claim"
import { NotificationOutboxEventTypes } from "./notification-outbox-contract"

export const pushOutboxEventType = NotificationOutboxEventTypes.pushEnqueue

export function shouldSkipPresentDevicesForPush(
  inApp: typeof notificationDeliveries.$inferSelect | undefined,
): boolean {
  if (!inApp) {
    return false
  }
  if (inApp.status === "acknowledged") {
    return true
  }
  if (inApp.status === "queued" || inApp.status === "processing") {
    return true
  }
  if (inApp.errorCode === "ACK_TIMEOUT") {
    return false
  }
  if (inApp.status === "sent") {
    return true
  }
  return false
}

export async function processPushEnqueueOutboxRow(row: ClaimedOutboxRow): Promise<void> {
  const recipientRowId = row.notificationRecipientId
  const db = getDb()
  const [ctx] = await db
    .select({
      notification: notifications,
      recipient: notificationRecipients,
    })
    .from(notificationRecipients)
    .innerJoin(notifications, eq(notificationRecipients.notificationId, notifications.id))
    .where(eq(notificationRecipients.id, recipientRowId))
    .limit(1)

  if (!ctx) {
    await failOutboxRow({
      id: row.id,
      error: "Recipient context not found.",
      attemptCount: row.attemptCount,
      dead: row.attemptCount >= env.NOTIFICATION_OUTBOX_MAX_ATTEMPTS,
    })
    return
  }

  const [inAppDelivery] = await db
    .select()
    .from(notificationDeliveries)
    .where(
      and(
        eq(notificationDeliveries.notificationRecipientId, recipientRowId),
        eq(notificationDeliveries.channel, "in_app"),
      ),
    )
    .limit(1)

  if (inAppDelivery?.status === "acknowledged") {
    await db
      .update(notificationDeliveries)
      .set({ status: "skipped", updatedAt: new Date() })
      .where(
        and(
          eq(notificationDeliveries.notificationRecipientId, recipientRowId),
          eq(notificationDeliveries.channel, "push"),
          sql`${notificationDeliveries.status} = 'queued'`,
        ),
      )
    await completeOutboxRow(row.id)
    return
  }

  if (inAppDelivery && (inAppDelivery.status === "queued" || inAppDelivery.status === "processing")) {
    await failOutboxRow({
      id: row.id,
      error: "Waiting for in-app delivery to finish.",
      attemptCount: row.attemptCount,
      dead: false,
    })
    return
  }

  const existingJobs = await db
    .select({ id: pushDeliveryJobs.id })
    .from(pushDeliveryJobs)
    .where(eq(pushDeliveryJobs.notificationRecipientId, recipientRowId))
    .limit(1)

  if (existingJobs.length > 0) {
    await db
      .update(notificationDeliveries)
      .set({
        status: "queued",
        lastAttemptedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(notificationDeliveries.notificationRecipientId, recipientRowId),
          eq(notificationDeliveries.channel, "push"),
          sql`${notificationDeliveries.status} NOT IN ('sent', 'dead')`,
        ),
      )
    await completeOutboxRow(row.id)
    return
  }

  const kind = ctx.recipient.recipientKind as RecipientKind
  const skipByPresence = shouldSkipPresentDevicesForPush(inAppDelivery)
  const presentDevices = skipByPresence
    ? await listPresentDeviceIds(kind, ctx.recipient.recipientId)
    : []
  const dto = toNotificationDto(ctx.notification, ctx.recipient)

  await enqueuePushForNotification(
    recipientRowId,
    kind,
    ctx.recipient.recipientId,
    ctx.notification.schoolId,
    dto,
    {
      skipDeviceIds: skipByPresence ? new Set(presentDevices) : undefined,
      priority: ctx.notification.priority,
    },
  )

  await db
    .update(notificationDeliveries)
    .set({
      status: "queued",
      lastAttemptedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(notificationDeliveries.notificationRecipientId, recipientRowId),
        eq(notificationDeliveries.channel, "push"),
      ),
    )

  await completeOutboxRow(row.id)
}