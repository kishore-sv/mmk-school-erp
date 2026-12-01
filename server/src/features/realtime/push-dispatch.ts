import { randomUUID } from "node:crypto"

import type { NotificationDto } from "../../realtime/protocol"
import type { NotificationPriority } from "./notifications/notification-priorities"
import { getNotificationDefinition, type NotificationTypeKey } from "./notifications/notification-registry"
import {
  pushContentForNotificationType,
  resolvePushSurfacePolicyFromMetadata,
} from "./notifications/push-privacy"
import { enqueuePushJob } from "../../queue/push-queue"
import type { RecipientKind } from "./recipient"
import { buildMobilePushNavigationData } from "./notifications/push-navigation-payload"
import { listActiveTokensForRecipient } from "./push-tokens.service"

/** @param notificationRecipientId Inbox row id (`notification_recipients.id`, same as API notification id). */
export async function enqueuePushForNotification(
  notificationRecipientId: string,
  kind: RecipientKind,
  recipientId: string,
  schoolId: string | null,
  dto: NotificationDto,
  options?: { skipDeviceIds?: ReadonlySet<string>; priority?: NotificationPriority },
): Promise<void> {
  const priority: NotificationPriority =
    options?.priority ?? (dto.priority as NotificationPriority | undefined) ?? "normal"
  const definition = getNotificationDefinition(dto.type as NotificationTypeKey)
  const pushSurfacePolicy = resolvePushSurfacePolicyFromMetadata(dto.metadata)
  const pushSurface = pushContentForNotificationType(definition, dto.title, dto.body, {
    pushSurfacePolicy,
  })
  const tokens = await listActiveTokensForRecipient(kind, recipientId, schoolId)
  for (const tokenRow of tokens) {
    const tokenDeviceId = "deviceId" in tokenRow ? tokenRow.deviceId : null
    if (tokenDeviceId && options?.skipDeviceIds?.has(tokenDeviceId)) {
      continue
    }
    const token = tokenRow.token
    const platform = tokenRow.platform
    const pushTokenId = tokenRow.id
    if (!token) {
      continue
    }
    await enqueuePushJob({
      pushTokenId,
      schoolId,
      notificationRecipientId,
      priority,
      idempotencyKey: `push:${notificationRecipientId}:${pushTokenId}`,
      correlationId: notificationRecipientId,
      payload: {
        pushTokenId,
        token,
        platform,
        title: pushSurface.title,
        body: pushSurface.body,
        idempotencyKey: `push:${notificationRecipientId}:${pushTokenId}`,
        maxAttempts: 5,
        priority,
        data: buildMobilePushNavigationData(dto, kind),
      },
    })
  }
}

export function newPushIdempotencyKey(scope: string): string {
  return `${scope}:${randomUUID()}`
}