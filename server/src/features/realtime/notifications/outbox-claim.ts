import { and, eq, inArray, sql } from "drizzle-orm"

import { getDb } from "../../../db"
import { env } from "../../../config"
import { notificationOutbox } from "../../../db/schema"

export type ClaimedOutboxRow = typeof notificationOutbox.$inferSelect

export async function recoverStaleOutboxClaims(eventType: string): Promise<void> {
  const db = getDb()
  const staleMs = env.NOTIFICATION_OUTBOX_STALE_MS
  await db
    .update(notificationOutbox)
    .set({
      status: "pending",
      processingStartedAt: null,
    })
    .where(
      and(
        eq(notificationOutbox.status, "processing"),
        eq(notificationOutbox.eventType, eventType),
        sql`${notificationOutbox.processingStartedAt} IS NOT NULL AND ${notificationOutbox.processingStartedAt} < now() - (${staleMs}::int * interval '1 millisecond')`,
      ),
    )
}

export async function claimOutboxForRecipient(
  notificationRecipientId: string,
  eventType: string,
): Promise<ClaimedOutboxRow | null> {
  const db = getDb()
  const maxAttempts = env.NOTIFICATION_OUTBOX_MAX_ATTEMPTS
  return db.transaction(async (tx) => {
    const locked = await tx.execute<{ id: string }>(sql`
      SELECT id FROM notification_outbox
      WHERE notification_recipient_id = ${notificationRecipientId}
        AND event_type = ${eventType}
        AND status IN ('pending', 'failed')
        AND attempt_count < ${maxAttempts}
        AND (next_retry_at IS NULL OR next_retry_at <= now())
      FOR UPDATE SKIP LOCKED
      LIMIT 1
    `)
    const lockedId = locked[0]?.id
    if (!lockedId) {
      return null
    }
    const [current] = await tx.select().from(notificationOutbox).where(eq(notificationOutbox.id, lockedId)).limit(1)
    if (!current) {
      return null
    }
    const [row] = await tx
      .update(notificationOutbox)
      .set({
        status: "processing",
        attemptCount: current.attemptCount + 1,
        processingStartedAt: new Date(),
        lastError: null,
      })
      .where(eq(notificationOutbox.id, current.id))
      .returning()
    return row ?? null
  })
}

export async function claimNextOutboxRow(eventType: string): Promise<ClaimedOutboxRow | null> {
  const db = getDb()
  const maxAttempts = env.NOTIFICATION_OUTBOX_MAX_ATTEMPTS
  return await db.transaction(async (tx) => {
    const candidates = await tx.execute<{ id: string }>(sql`
      SELECT id FROM notification_outbox
      WHERE event_type = ${eventType}
        AND status IN ('pending', 'failed')
        AND attempt_count < ${maxAttempts}
        AND (next_retry_at IS NULL OR next_retry_at <= now())
      ORDER BY
        CASE priority
          WHEN 'critical' THEN 1
          WHEN 'high' THEN 2
          WHEN 'normal' THEN 3
          WHEN 'low' THEN 4
          ELSE 5
        END,
        created_at
      FOR UPDATE SKIP LOCKED
      LIMIT 1
    `)
    const id = candidates[0]?.id
    if (!id) {
      return null
    }
    const [current] = await tx.select().from(notificationOutbox).where(eq(notificationOutbox.id, id)).limit(1)
    if (!current) {
      return null
    }
    const [row] = await tx
      .update(notificationOutbox)
      .set({
        status: "processing",
        attemptCount: current.attemptCount + 1,
        processingStartedAt: new Date(),
        lastError: null,
      })
      .where(eq(notificationOutbox.id, id))
      .returning()
    return row ?? null
  })
}

export async function completeOutboxRow(id: string): Promise<void> {
  const db = getDb()
  await db
    .update(notificationOutbox)
    .set({ status: "completed", processedAt: new Date(), processingStartedAt: null, lastError: null })
    .where(eq(notificationOutbox.id, id))
}

export async function failOutboxRow(input: {
  id: string
  error: string
  attemptCount: number
  dead: boolean
}): Promise<void> {
  const db = getDb()
  const now = new Date()
  if (input.dead) {
    await db
      .update(notificationOutbox)
      .set({
        status: "dead",
        lastError: input.error.slice(0, 500),
        processingStartedAt: null,
        processedAt: now,
      })
      .where(eq(notificationOutbox.id, input.id))
    return
  }
  const delayMs = Math.min(300_000, 1000 * 2 ** input.attemptCount)
  await db
    .update(notificationOutbox)
    .set({
      status: "failed",
      lastError: input.error.slice(0, 500),
      processingStartedAt: null,
      nextRetryAt: new Date(now.getTime() + delayMs),
    })
    .where(eq(notificationOutbox.id, input.id))
}