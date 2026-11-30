import { randomUUID } from "node:crypto"

import type { NotificationDto } from "../../realtime/protocol"
import { enqueuePushJob } from "../../queue/push-queue"
import type { RecipientKind } from "./recipient"
import { listActiveTokensForRecipient } from "./push-tokens.service"

export async function enqueuePushForNotification(
  notificationId: string,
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
      notificationId,
      idempotencyKey: `push:${notificationId}:${pushTokenId}`,
      correlationId: notificationId,
      payload: {
        pushTokenId,
        token,
        platform,
        title: dto.title,
        body: dto.body,
        idempotencyKey: `push:${notificationId}:${pushTokenId}`,
        maxAttempts: 5,
        data: { notificationId: dto.id },
      },
    })
  }
}

export function newPushIdempotencyKey(scope: string): string {
  return `${scope}:${randomUUID()}`
}