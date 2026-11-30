import type { NotificationDto } from "../../../realtime/protocol"
import type { notifications } from "../../../db/schema"
import type { notificationRecipients } from "../../../db/schema"

type NotificationRow = typeof notifications.$inferSelect
type RecipientRow = typeof notificationRecipients.$inferSelect

export function toNotificationDto(notification: NotificationRow, recipient: RecipientRow): NotificationDto {
  const metadata: Record<string, unknown> = {
    ...(notification.metadata ?? {}),
    notificationType: notification.notificationType,
    category: notification.category,
    priority: notification.priority,
    iconKey: notification.iconKey,
    actionKey: notification.actionKey,
    actionParams: notification.actionParams ?? {},
    notificationId: notification.id,
  }
  return {
    id: recipient.id,
    title: notification.title,
    body: notification.body,
    readAt: recipient.readAt?.toISOString() ?? null,
    createdAt: notification.createdAt.toISOString(),
    metadata,
    type: notification.notificationType,
    category: notification.category,
    priority: notification.priority,
    iconKey: notification.iconKey,
    actionKey: notification.actionKey,
  }
}