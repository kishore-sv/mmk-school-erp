import { and, eq, sql } from "drizzle-orm"

import { getDb } from "../../../db"
import { notificationDeliveries, notificationRecipients, notifications } from "../../../db/schema"
import type { SocketPrincipal } from "../../../realtime/socket-types"
import { recipientKindForPrincipal } from "../recipient"
import { recordSharedDeliveryAck } from "./delivery-ack-coordination"

export async function acknowledgeNotificationDelivered(
  principal: SocketPrincipal,
  notificationRecipientId: string,
): Promise<boolean> {
  const kind = recipientKindForPrincipal(principal)
  if (!kind || kind === "platform_admin") {
    return false
  }

  const db = getDb()
  const [ctx] = await db
    .select({
      recipient: notificationRecipients,
      notification: notifications,
    })
    .from(notificationRecipients)
    .innerJoin(notifications, eq(notificationRecipients.notificationId, notifications.id))
    .where(eq(notificationRecipients.id, notificationRecipientId))
    .limit(1)

  if (!ctx) {
    return false
  }
  if (ctx.recipient.recipientKind !== kind || ctx.recipient.recipientId !== principal.userId) {
    return false
  }
  const schoolId = ctx.notification.schoolId
  if (schoolId && principal.schoolId && schoolId !== principal.schoolId) {
    return false
  }
  if (ctx.notification.tenantId && principal.tenantId && ctx.notification.tenantId !== principal.tenantId) {
    return false
  }

  await recordSharedDeliveryAck(notificationRecipientId)

  await db
    .update(notificationDeliveries)
    .set({
      status: "acknowledged",
      deliveredAt: new Date(),
      updatedAt: new Date(),
      errorCode: null,
    })
    .where(
      and(
        eq(notificationDeliveries.notificationRecipientId, notificationRecipientId),
        eq(notificationDeliveries.channel, "in_app"),
        sql`${notificationDeliveries.status} IN ('processing', 'queued', 'sent')`,
      ),
    )

  return true
}