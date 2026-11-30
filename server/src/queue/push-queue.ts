import { RedisClient } from "bun"
import { eq } from "drizzle-orm"

import { env } from "../config"
import { getDb } from "../db"
import { pushDeliveryJobs } from "../db/schema"
import { log } from "../utils/logger"
import type { NotificationPriority } from "../features/realtime/notifications/notification-priorities"
import { pushQueueScore } from "./push-priority"

const READY_KEY = "mmk:push:ready"
const PAYLOAD_PREFIX = "mmk:push:payload:"
const IDEM_PREFIX = "mmk:push:idem:"

let client: RedisClient | null = null

function redis(): RedisClient {
  client ??= new RedisClient(env.REDIS_URL)
  return client
}

export type PushJobPayload = {
  id: string
  pushJobId: string
  pushTokenId: string
  token: string
  platform: "ios" | "android" | "web"
  title: string
  body: string
  idempotencyKey: string
  attempt: number
  maxAttempts: number
  priority: NotificationPriority
  correlationId?: string | null
  data?: Record<string, string>
}

export async function enqueuePushJob(input: {
  pushTokenId: string
  schoolId?: string | null
  /** References `notification_recipients.id` (inbox id). */
  notificationRecipientId?: string | null
  idempotencyKey: string
  payload: Omit<PushJobPayload, "id" | "pushJobId" | "attempt">
  maxAttempts?: number
  correlationId?: string | null
  priority?: NotificationPriority
}): Promise<string | null> {
  const db = getDb()
  const existing = await db
    .select({ id: pushDeliveryJobs.id })
    .from(pushDeliveryJobs)
    .where(eq(pushDeliveryJobs.idempotencyKey, input.idempotencyKey))
    .limit(1)
  if (existing[0]) {
    return existing[0].id
  }
  const availableAtMs = Date.now()
  const storedPayload = {
    ...input.payload,
    availableAtMs,
    priority: input.priority ?? "normal",
  }
  const [row] = await db
    .insert(pushDeliveryJobs)
    .values({
      schoolId: input.schoolId ?? null,
      notificationRecipientId: input.notificationRecipientId ?? null,
      pushTokenId: input.pushTokenId,
      status: "queued",
      idempotencyKey: input.idempotencyKey,
      maxAttempts: input.maxAttempts ?? 5,
      correlationId: input.correlationId ?? null,
      priority: input.priority ?? "normal",
      payload: storedPayload as Record<string, unknown>,
    })
    .returning()
  if (!row) {
    return null
  }

  const job: PushJobPayload = {
    ...input.payload,
    id: row.id,
    pushJobId: row.id,
    attempt: 0,
    maxAttempts: row.maxAttempts,
    priority: row.priority ?? input.priority ?? "normal",
    correlationId: input.correlationId ?? null,
  }
  try {
    const connection = redis()
    const reserved = await connection.send("SET", [IDEM_PREFIX + input.idempotencyKey, row.id, "NX", "EX", "86400"])
    if (reserved !== "OK" && reserved !== null) {
      return row.id
    }
    await connection.send("SET", [
      PAYLOAD_PREFIX + row.id,
      JSON.stringify({ ...job, availableAtMs }),
      "EX",
      "86400",
    ])
    await connection.send("ZADD", [
      READY_KEY,
      String(pushQueueScore(job.priority, availableAtMs)),
      row.id,
    ])
    return row.id
  } catch (error) {
    log("error", "push enqueue failed", { jobId: row.id, error: error instanceof Error ? error.name : "unknown" })
    await db
      .update(pushDeliveryJobs)
      .set({ status: "failed", lastError: "Queue unavailable.", updatedAt: new Date() })
      .where(eq(pushDeliveryJobs.id, row.id))
    return row.id
  }
}

export async function pingPushQueue(): Promise<boolean> {
  try {
    const pong = await redis().send("PING", [])
    return pong === "PONG"
  } catch {
    return false
  }
}