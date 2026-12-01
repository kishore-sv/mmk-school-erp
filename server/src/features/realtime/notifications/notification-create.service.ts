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
import { NotificationOutboxEventTypes } from "./notification-outbox-contract"

const RECIPIENT_INSERT_BATCH = 100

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

async function loadIdempotentCreate(
  db: Database,
  idempotencyKey: string,
): Promise<{ notificationId: string; recipients: CreatedRecipientRecord[]; idempotent: boolean } | null> {
  const [existing] = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(eq(notifications.idempotencyKey, idempotencyKey))
    .limit(1)
  if (!existing) {
    return null
  }
  const rows = await db
    .select({
      recipientRowId: notificationRecipients.id,
      notificationId: notificationRecipients.notificationId,
      kind: notificationRecipients.recipientKind,
      recipientId: notificationRecipients.recipientId,
    })
    .from(notificationRecipients)
    .where(eq(notificationRecipients.notificationId, existing.id))
  return { notificationId: existing.id, recipients: rows, idempotent: true }
}

async function insertRecipientsBatched(
  tx: Database,
  notificationId: string,
  recipients: TrustedRecipientInput[],
  priority: string,
  channels: { inApp: boolean; push: boolean },
): Promise<CreatedRecipientRecord[]> {
  const created: CreatedRecipientRecord[] = []

  for (let i = 0; i < recipients.length; i += RECIPIENT_INSERT_BATCH) {
    const batch = recipients.slice(i, i + RECIPIENT_INSERT_BATCH)
    if (batch.length === 0) {
      continue
    }

    const recipientRows = await tx
      .insert(notificationRecipients)
      .values(
        batch.map((recipient) => ({
          notificationId,
          recipientKind: recipient.kind,
          recipientId: recipient.recipientId,
        })),
      )
      .returning()

    if (channels.inApp) {
      await tx.insert(notificationOutbox).values(
        recipientRows.map((recipientRow) => ({
          notificationRecipientId: recipientRow.id,
          eventType: NotificationOutboxEventTypes.inAppDeliver,
          payload: { notificationId, recipientId: recipientRow.id },
          priority,
          status: "pending" as const,
          idempotencyKey: `in_app:${recipientRow.id}`,
        })),
      )
      await tx.insert(notificationDeliveries).values(
        recipientRows.map((recipientRow) => ({
          notificationRecipientId: recipientRow.id,
          channel: "in_app" as const,
          status: "queued" as const,
        })),
      )
    }

    if (channels.push) {
      await tx.insert(notificationOutbox).values(
        recipientRows.map((recipientRow) => ({
          notificationRecipientId: recipientRow.id,
          eventType: NotificationOutboxEventTypes.pushEnqueue,
          payload: { notificationId, recipientId: recipientRow.id },
          priority,
          status: "pending" as const,
          idempotencyKey: `push:${recipientRow.id}`,
        })),
      )
      await tx.insert(notificationDeliveries).values(
        recipientRows.map((recipientRow) => ({
          notificationRecipientId: recipientRow.id,
          channel: "push" as const,
          status: "queued" as const,
        })),
      )
    }

    for (let j = 0; j < recipientRows.length; j++) {
      const recipientRow = recipientRows[j]!
      const source = batch[j]!
      created.push({
        recipientRowId: recipientRow.id,
        notificationId,
        kind: source.kind,
        recipientId: source.recipientId,
      })
    }
  }

  return created
}

async function createNotificationsInTx(
  tx: Database,
  input: CreateNotificationInput,
): Promise<{ notificationId: string; recipients: CreatedRecipientRecord[]; idempotent: boolean }> {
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

  const createdRecipients = await insertRecipientsBatched(
    tx,
    notification.id,
    input.recipients,
    definition.priority,
    definition.channels,
  )

  return { notificationId: notification.id, recipients: createdRecipients, idempotent: false }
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
    const existing = await loadIdempotentCreate(db, input.idempotencyKey)
    if (existing) {
      return existing
    }
  }

  try {
    if (executor) {
      return await createNotificationsInTx(executor, input)
    }
    return await getDb().transaction(async (tx) => createNotificationsInTx(tx, input))
  } catch (error) {
    if (input.idempotencyKey && error instanceof Error && error.message.includes("unique")) {
      const existing = await loadIdempotentCreate(db, input.idempotencyKey)
      if (existing) {
        return existing
      }
    }
    throw error
  }
}

export function newNotificationIdempotencyKey(scope?: string): string {
  return scope ? `${scope}:${randomUUID()}` : randomUUID()
}