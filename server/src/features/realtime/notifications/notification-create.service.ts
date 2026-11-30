import { eq } from "drizzle-orm"
import { randomUUID } from "node:crypto"

import { getDb, type Database } from "../../../db"
import {
  notificationDeliveries,
  notificationOutbox,
  notificationRecipients,
  notifications,
} from "../../../db/schema"
import { ApiError } from "../../platform/errors"
import type { RecipientKind } from "../recipient"
import {
  getNotificationDefinition,
  renderNotificationContent,
  type NotificationTypeKey,
} from "./notification-registry"
import { resolveAuthoritativePushSurfacePolicy } from "./push-surface-allowlist"

export type TrustedRecipientInput = {
  kind: RecipientKind
  recipientId: string
}

export type CreateNotificationInput = {
  type: NotificationTypeKey
  variables: Record<string, string>
  recipients: TrustedRecipientInput[]
  schoolId?: string | null
  tenantId?: string | null
  metadata?: Record<string, unknown>
  actionParams?: Record<string, unknown>
  sourceModule?: string
  sourceEntityId?: string
  idempotencyKey?: string
  expiresAt?: Date
  /**
   * Server-only scope key; must match `DETAILED_PUSH_SOURCE_MODULES` in `push-surface-allowlist.ts`.
   * Ignored when not allowlisted.
   */
  detailedPushSourceModule?: string
}

export type CreatedRecipientRecord = {
  recipientRowId: string
  notificationId: string
  kind: RecipientKind
  recipientId: string
}

export async function createNotificationsTransactional(
  input: CreateNotificationInput,
  executor?: Database,
): Promise<{ notificationId: string; recipients: CreatedRecipientRecord[]; idempotent: boolean }> {
  if (input.recipients.length === 0) {
    throw new ApiError(400, "VALIDATION_ERROR", "At least one recipient is required.")
  }

  const db = executor ?? getDb()

  if (input.idempotencyKey) {
    const existing = await db
      .select({ id: notifications.id })
      .from(notifications)
      .where(eq(notifications.idempotencyKey, input.idempotencyKey))
      .limit(1)
    if (existing[0]) {
      const rows = await db
        .select({
          recipientRowId: notificationRecipients.id,
          notificationId: notificationRecipients.notificationId,
          kind: notificationRecipients.recipientKind,
          recipientId: notificationRecipients.recipientId,
        })
        .from(notificationRecipients)
        .where(eq(notificationRecipients.notificationId, existing[0].id))
      return { notificationId: existing[0].id, recipients: rows, idempotent: true }
    }
  }

  const { definition, title, body, actionKey } = renderNotificationContent(input.type, input.variables)

  const clientMetadata = { ...(input.metadata ?? {}) }
  delete clientMetadata.pushSurfacePolicy
  delete clientMetadata.lockScreenSafe

  const pushSurfacePolicy = resolveAuthoritativePushSurfacePolicy({
    notificationType: input.type,
    sourceModule: input.sourceModule,
    detailedPushSourceModule: input.detailedPushSourceModule,
  })

  const mergedMetadata: Record<string, unknown> = {
    ...clientMetadata,
    notificationType: definition.type,
    category: definition.category,
    iconKey: definition.icon,
    priority: definition.priority,
    pushSurfacePolicy,
  }

  const mergedActionParams = { ...(input.actionParams ?? {}) }

  try {
    return await db.transaction(async (tx) => {
      const [notification] = await tx
        .insert(notifications)
        .values({
          schoolId: input.schoolId ?? null,
          tenantId: input.tenantId ?? null,
          notificationType: definition.type,
          category: definition.category,
          priority: definition.priority,
          title,
          body,
          iconKey: definition.icon,
          metadata: mergedMetadata,
          actionKey,
          actionParams: mergedActionParams,
          sourceModule: input.sourceModule ?? null,
          sourceEntityId: input.sourceEntityId ?? null,
          idempotencyKey: input.idempotencyKey ?? null,
          expiresAt: input.expiresAt ?? null,
        })
        .returning()

      if (!notification) {
        throw new Error("Notification insert failed.")
      }

      const createdRecipients: CreatedRecipientRecord[] = []

      for (const recipient of input.recipients) {
        const [recipientRow] = await tx
          .insert(notificationRecipients)
          .values({
            notificationId: notification.id,
            recipientKind: recipient.kind,
            recipientId: recipient.recipientId,
          })
          .returning()

        if (!recipientRow) {
          throw new Error("Notification recipient insert failed.")
        }

        if (definition.channels.inApp) {
          const inAppOutboxKey = `in_app:${recipientRow.id}`
          await tx.insert(notificationOutbox).values({
            notificationRecipientId: recipientRow.id,
            eventType: "notification.in_app.deliver",
            payload: { notificationId: notification.id, recipientId: recipientRow.id },
            priority: definition.priority,
            status: "pending",
            idempotencyKey: inAppOutboxKey,
          })
          await tx.insert(notificationDeliveries).values({
            notificationRecipientId: recipientRow.id,
            channel: "in_app",
            status: "queued",
          })
        }

        if (definition.channels.push) {
          const pushOutboxKey = `push:${recipientRow.id}`
          await tx.insert(notificationOutbox).values({
            notificationRecipientId: recipientRow.id,
            eventType: "notification.push.enqueue",
            payload: { notificationId: notification.id, recipientId: recipientRow.id },
            priority: definition.priority,
            status: "pending",
            idempotencyKey: pushOutboxKey,
          })
          await tx.insert(notificationDeliveries).values({
            notificationRecipientId: recipientRow.id,
            channel: "push",
            status: "queued",
          })
        }

        createdRecipients.push({
          recipientRowId: recipientRow.id,
          notificationId: notification.id,
          kind: recipient.kind,
          recipientId: recipient.recipientId,
        })
      }

      return { notificationId: notification.id, recipients: createdRecipients, idempotent: false }
    })
  } catch (error) {
    if (input.idempotencyKey && error instanceof Error && error.message.includes("unique")) {
      const existing = await db
        .select({ id: notifications.id })
        .from(notifications)
        .where(eq(notifications.idempotencyKey, input.idempotencyKey))
        .limit(1)
      if (existing[0]) {
        const rows = await db
          .select({
            recipientRowId: notificationRecipients.id,
            notificationId: notificationRecipients.notificationId,
            kind: notificationRecipients.recipientKind,
            recipientId: notificationRecipients.recipientId,
          })
          .from(notificationRecipients)
          .where(eq(notificationRecipients.notificationId, existing[0].id))
        return { notificationId: existing[0].id, recipients: rows, idempotent: true }
      }
    }
    throw error
  }
}

export function newNotificationIdempotencyKey(scope?: string): string {
  return scope ? `${scope}:${randomUUID()}` : randomUUID()
}