import { randomUUID } from "node:crypto"

import type { NotificationDto } from "../../realtime/protocol"
import { enqueuePushJob } from "../../queue/push-queue"
import type { RecipientKind } from "./recipient"
import { listActiveTokensForRecipient } from "./push-tokens.service"

/** @param notificationRecipientId Inbox row id (`notification_recipients.id`, same as API notification id). */
export async function enqueuePushForNotification(
  notificationRecipientId: string,
  kind: RecipientKind,
  recipientId: string,
  schoolId: string | null,
  dto: NotificationDto,
): Promise<void> {
  const tokens = await listActiveTokensForRecipient(kind, recipientId, schoolId)
  for (const tokenRow of tokens) {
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
      idempotencyKey: `push:${notificationRecipientId}:${pushTokenId}`,
      correlationId: notificationRecipientId,
      payload: {
        pushTokenId,
        token,
        platform,
        title: dto.title,
        body: dto.body,
        idempotencyKey: `push:${notificationRecipientId}:${pushTokenId}`,
        maxAttempts: 5,
        data: { notificationId: dto.id },
      },
    })
  }
}

export function newPushIdempotencyKey(scope: string): string {
  return `${scope}:${randomUUID()}`
}