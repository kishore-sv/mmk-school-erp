import { and, eq, inArray } from "drizzle-orm"

import { env } from "../../../config"
import { getDb } from "../../../db"
import { notificationOutbox } from "../../../db/schema"
import { shouldSkipInlineInAppDelivery } from "./notification-delivery-record"
import { NotificationOutboxEventTypes } from "./notification-outbox-contract"

/**
 * Inline delivery compatibility is disabled when `NOTIFICATION_INLINE_DELIVERY=false`.
 * When the outbox runner is enabled, inline must not emit if an outbox row will deliver the same channel.
 */
export async function shouldRunInlineInAppDelivery(notificationRecipientId: string): Promise<boolean> {
  if (!env.NOTIFICATION_INLINE_DELIVERY) {
    return false
  }
  if (await shouldSkipInlineInAppDelivery(notificationRecipientId)) {
    return false
  }
  if (!env.NOTIFICATION_OUTBOX_ENABLED) {
    return true
  }
  return !(await hasActiveInAppOutboxRow(notificationRecipientId))
}

export async function shouldRunInlinePushEnqueue(notificationRecipientId: string): Promise<boolean> {
  if (!env.NOTIFICATION_INLINE_DELIVERY) {
    return false
  }
  if (!env.NOTIFICATION_OUTBOX_ENABLED) {
    return true
  }
  return !(await hasActivePushOutboxRow(notificationRecipientId))
}

async function hasActiveInAppOutboxRow(notificationRecipientId: string): Promise<boolean> {
  const db = getDb()
  const [row] = await db
    .select({ id: notificationOutbox.id })
    .from(notificationOutbox)
    .where(
      and(
        eq(notificationOutbox.notificationRecipientId, notificationRecipientId),
        eq(notificationOutbox.eventType, NotificationOutboxEventTypes.inAppDeliver),
        inArray(notificationOutbox.status, ["pending", "processing", "failed"]),
      ),
    )
    .limit(1)
  return Boolean(row)
}

async function hasActivePushOutboxRow(notificationRecipientId: string): Promise<boolean> {
  const db = getDb()
  const [row] = await db
    .select({ id: notificationOutbox.id })
    .from(notificationOutbox)
    .where(
      and(
        eq(notificationOutbox.notificationRecipientId, notificationRecipientId),
        eq(notificationOutbox.eventType, NotificationOutboxEventTypes.pushEnqueue),
        inArray(notificationOutbox.status, ["pending", "processing", "failed"]),
      ),
    )
    .limit(1)
  return Boolean(row)
}