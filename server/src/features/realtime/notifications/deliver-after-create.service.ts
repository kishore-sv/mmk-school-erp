import { env } from "../../../config"
import { RealtimeEvents } from "../../../realtime/protocol"
import { emitToRecipient, emitUnreadCount } from "../realtime.emit"
import type { CreatedRecipientRecord } from "./notification-create.service"
import { recordInlineInAppDelivery, recordInlinePushEnqueue } from "./notification-delivery-record"
import { shouldRunInlineInAppDelivery, shouldRunInlinePushEnqueue } from "./inline-delivery"
import { toNotificationDto } from "./notification-dto"
import { claimOutboxForRecipient } from "./outbox-claim"
import { inAppOutboxEventType, processInAppOutboxRow } from "./process-in-app-outbox"
import { processPushEnqueueOutboxRow, pushOutboxEventType } from "./process-push-outbox"
import { enqueuePushForNotification } from "../push-dispatch"
import { unreadCount } from "../notifications.service"
import { getDb } from "../../../db"
import { eq } from "drizzle-orm"
import { notificationRecipients, notifications } from "../../../db/schema"

async function loadRowForRecipient(record: CreatedRecipientRecord) {
  const db = getDb()
  const [row] = await db
    .select({ notification: notifications, recipient: notificationRecipients })
    .from(notificationRecipients)
    .innerJoin(notifications, eq(notificationRecipients.notificationId, notifications.id))
    .where(eq(notificationRecipients.id, record.recipientRowId))
    .limit(1)
  return row ?? null
}

async function deliverInlineInApp(record: CreatedRecipientRecord): Promise<void> {
  const run = await shouldRunInlineInAppDelivery(record.recipientRowId)
  if (!run) {
    return
  }
  const row = await loadRowForRecipient(record)
  if (!row) {
    return
  }
  const dto = toNotificationDto(row.notification, row.recipient)
  const schoolId = row.notification.schoolId
  emitToRecipient({
    kind: record.kind,
    recipientId: record.recipientId,
    schoolId,
    tenantId: row.notification.tenantId,
    event: RealtimeEvents.notificationNew,
    payload: dto,
  })
  const count = await unreadCount({
    kind: record.kind,
    recipientId: record.recipientId,
    schoolId,
  })
  emitUnreadCount(record.kind, record.recipientId, schoolId, count, row.notification.tenantId)
  await recordInlineInAppDelivery(record.recipientRowId)
}

async function deliverInlinePush(record: CreatedRecipientRecord): Promise<void> {
  const run = await shouldRunInlinePushEnqueue(record.recipientRowId)
  if (!run) {
    return
  }
  const row = await loadRowForRecipient(record)
  if (!row) {
    return
  }
  const dto = toNotificationDto(row.notification, row.recipient)
  await enqueuePushForNotification(
    record.recipientRowId,
    record.kind,
    record.recipientId,
    row.notification.schoolId,
    dto,
  )
  await recordInlinePushEnqueue(record.recipientRowId)
}

/** Flushes in-app + push delivery right after notification rows are created (announcements, chat, etc.). */
export async function deliverNotificationsAfterCreate(records: CreatedRecipientRecord[]): Promise<void> {
  if (records.length === 0) {
    return
  }

  for (const record of records) {
    if (env.NOTIFICATION_OUTBOX_ENABLED) {
      const inAppRow = await claimOutboxForRecipient(record.recipientRowId, inAppOutboxEventType)
      if (inAppRow) {
        await processInAppOutboxRow(inAppRow)
      }
      const pushRow = await claimOutboxForRecipient(record.recipientRowId, pushOutboxEventType)
      if (pushRow) {
        await processPushEnqueueOutboxRow(pushRow)
      }
      continue
    }

    if (env.NOTIFICATION_INLINE_DELIVERY) {
      await deliverInlineInApp(record)
      await deliverInlinePush(record)
    }
  }
}