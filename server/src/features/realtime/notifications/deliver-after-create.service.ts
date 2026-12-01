import { env } from "../../../config"
import { log } from "../../../utils/logger"
import { RealtimeEvents } from "../../../realtime/protocol"
import { emitToRecipient, emitUnreadCount } from "../realtime.emit"
import type { CreatedRecipientRecord } from "./notification-create.service"
import { recordInlineInAppDelivery, recordInlinePushEnqueue } from "./notification-delivery-record"
import { shouldRunInlineInAppDelivery, shouldRunInlinePushEnqueue } from "./inline-delivery"
import { toNotificationDto } from "./notification-dto"
import { claimOutboxForRecipient } from "./outbox-claim"
import { wakeNotificationOutboxRunner } from "./outbox-runner"
import { inAppOutboxEventType, processInAppOutboxRow } from "./process-in-app-outbox"
import { processPushEnqueueOutboxRow, pushOutboxEventType } from "./process-push-outbox"
import { enqueuePushForNotification } from "../push-dispatch"
import { unreadCount } from "../notifications.service"
import { getDb } from "../../../db"
import { eq } from "drizzle-orm"
import { notificationRecipients, notifications } from "../../../db/schema"

const DELIVER_CONCURRENCY = 12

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

async function claimInAppOutboxWithRetry(recipientRowId: string, attempts = 4): Promise<Awaited<ReturnType<typeof claimOutboxForRecipient>>> {
  for (let attempt = 0; attempt < attempts; attempt++) {
    const row = await claimOutboxForRecipient(recipientRowId, inAppOutboxEventType)
    if (row) {
      return row
    }
    if (attempt < attempts - 1) {
      await new Promise((resolve) => setTimeout(resolve, 25 * (attempt + 1)))
    }
  }
  return null
}

async function deliverOneRecord(record: CreatedRecipientRecord, skipAckWait: boolean): Promise<void> {
  if (env.NOTIFICATION_OUTBOX_ENABLED) {
    const inAppRow = await claimInAppOutboxWithRetry(record.recipientRowId)
    if (inAppRow) {
      await processInAppOutboxRow(inAppRow, { skipAckWait })
    } else {
      wakeNotificationOutboxRunner()
    }
    const pushRow = await claimOutboxForRecipient(record.recipientRowId, pushOutboxEventType)
    if (pushRow) {
      await processPushEnqueueOutboxRow(pushRow)
    } else {
      wakeNotificationOutboxRunner()
    }
    return
  }

  if (env.NOTIFICATION_INLINE_DELIVERY) {
    await deliverInlineInApp(record)
    await deliverInlinePush(record)
  }
}

/** Flushes in-app + push delivery after notification rows are created (announcements, chat, etc.). */
export async function deliverNotificationsAfterCreate(
  records: CreatedRecipientRecord[],
  options?: { skipAckWait?: boolean },
): Promise<void> {
  if (records.length === 0) {
    return
  }

  const skipAckWait = options?.skipAckWait ?? records.length > 25

  for (let i = 0; i < records.length; i += DELIVER_CONCURRENCY) {
    const chunk = records.slice(i, i + DELIVER_CONCURRENCY)
    await Promise.all(chunk.map((record) => deliverOneRecord(record, skipAckWait)))
  }
}

/** Non-blocking publish fan-out; errors are logged and the outbox runner can retry. */
export function scheduleDeliverNotificationsAfterCreate(records: CreatedRecipientRecord[]): void {
  if (records.length === 0) {
    return
  }
  void deliverNotificationsAfterCreate(records, { skipAckWait: true }).catch((error) => {
    log("warn", "post-create notification delivery failed", {
      count: records.length,
      error: error instanceof Error ? error.message : "unknown",
    })
  })
}