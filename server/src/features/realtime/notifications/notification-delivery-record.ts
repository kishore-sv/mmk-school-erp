import { and, eq, sql } from "drizzle-orm"

import { getDb } from "../../../db"
import { notificationDeliveries } from "../../../db/schema"
import { getRealtimeServer } from "../realtime.emit"

export type DeliveryChannel = "in_app" | "push"

export async function getDeliveryStatus(
  notificationRecipientId: string,
  channel: DeliveryChannel,
): Promise<typeof notificationDeliveries.$inferSelect["status"] | null> {
  const db = getDb()
  const [row] = await db
    .select({ status: notificationDeliveries.status })
    .from(notificationDeliveries)
    .where(
      and(
        eq(notificationDeliveries.notificationRecipientId, notificationRecipientId),
        eq(notificationDeliveries.channel, channel),
      ),
    )
    .limit(1)
  return row?.status ?? null
}

/** Returns true when inline emit/enqueue must not run again (idempotent compat). */
export async function shouldSkipInlineInAppDelivery(notificationRecipientId: string): Promise<boolean> {
  const status = await getDeliveryStatus(notificationRecipientId, "in_app")
  return status === "sent" || status === "processing" || status === "acknowledged"
}

/**
 * Records best-effort in-app delivery after legacy inline Socket.IO emit.
 * Does not modify notification_outbox — workers own outbox completion in Phase B.
 */
export async function recordInlineInAppDelivery(notificationRecipientId: string): Promise<void> {
  const db = getDb()
  const now = new Date()
  const socketReady = getRealtimeServer() != null
  await db
    .update(notificationDeliveries)
    .set({
      status: socketReady ? "sent" : "queued",
      deliveredAt: socketReady ? now : null,
      lastAttemptedAt: now,
      updatedAt: now,
      errorCode: socketReady ? null : "SOCKET_IO_UNAVAILABLE",
    })
    .where(
      and(
        eq(notificationDeliveries.notificationRecipientId, notificationRecipientId),
        eq(notificationDeliveries.channel, "in_app"),
        sql`${notificationDeliveries.status} NOT IN ('sent', 'acknowledged')`,
      ),
    )
}

/** Marks push channel delivery as queued after push_delivery_jobs were created. */
export async function recordInlinePushEnqueue(notificationRecipientId: string): Promise<void> {
  const db = getDb()
  const now = new Date()
  await db
    .update(notificationDeliveries)
    .set({
      status: "queued",
      lastAttemptedAt: now,
      updatedAt: now,
    })
    .where(
      and(
        eq(notificationDeliveries.notificationRecipientId, notificationRecipientId),
        eq(notificationDeliveries.channel, "push"),
      ),
    )
}