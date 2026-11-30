import { RedisClient, SQL } from "bun"

import { log } from "../logger"
import type { PushJobPayload } from "../push/provider"
import { pushQueueScore } from "./push-priority"
import { PAYLOAD_PREFIX, PROCESSING_KEY, READY_KEY } from "./push-claim"

const RECONCILE_LOCK_KEY = "mmk:push:reconcile:lock"
const DEFAULT_BATCH_SIZE = 100

export type PushQueueReconcileOptions = {
  batchSize?: number
  lockTtlMs?: number
  workerId?: string
}

export type PushQueueReconcileMetrics = {
  scanned: number
  restored: number
  skippedAlreadyQueued: number
  failures: number
}

type QueuedJobRow = {
  id: string
  priority: string
  payload: Record<string, unknown>
  updated_at: Date | string
  attempts: number
  max_attempts: number
  idempotency_key: string
  push_token_id: string
  correlation_id: string | null
}

function availableAtMsFromRow(row: QueuedJobRow): number {
  const fromPayload = parsePayloadRecord(row.payload).availableAtMs
  if (typeof fromPayload === "number" && Number.isFinite(fromPayload)) {
    return fromPayload
  }
  const updated =
    row.updated_at instanceof Date ? row.updated_at.getTime() : Date.parse(String(row.updated_at))
  return Number.isFinite(updated) ? updated : Date.now()
}

function parsePayloadRecord(payload: QueuedJobRow["payload"]): Record<string, unknown> {
  if (typeof payload === "string") {
    try {
      return JSON.parse(payload) as Record<string, unknown>
    } catch {
      return {}
    }
  }
  return (payload ?? {}) as Record<string, unknown>
}

function buildRedisPayload(row: QueuedJobRow): PushJobPayload {
  const base = parsePayloadRecord(row.payload) as Partial<PushJobPayload>
  const priority = (base.priority ?? row.priority ?? "normal") as PushJobPayload["priority"]
  return {
    id: row.id,
    pushJobId: row.id,
    pushTokenId: String(base.pushTokenId ?? row.push_token_id),
    token: String(base.token ?? ""),
    platform: (base.platform ?? "android") as PushJobPayload["platform"],
    title: String(base.title ?? ""),
    body: String(base.body ?? ""),
    idempotencyKey: String(base.idempotencyKey ?? row.idempotency_key),
    attempt: typeof base.attempt === "number" ? base.attempt : row.attempts,
    maxAttempts: typeof base.maxAttempts === "number" ? base.maxAttempts : row.max_attempts,
    priority,
    correlationId: base.correlationId ?? row.correlation_id,
    data: base.data as Record<string, string> | undefined,
  }
}

export async function acquirePushReconcileLock(
  redis: RedisClient,
  workerId: string,
  lockTtlMs: number,
): Promise<boolean> {
  const result = await redis.send("SET", [RECONCILE_LOCK_KEY, workerId, "NX", "PX", String(lockTtlMs)])
  return result === "OK"
}

export async function releasePushReconcileLock(redis: RedisClient, workerId: string): Promise<void> {
  const current = await redis.get(RECONCILE_LOCK_KEY)
  if (current === workerId) {
    await redis.del(RECONCILE_LOCK_KEY)
  }
}

export async function restoreQueuedPushJobToRedis(
  redis: RedisClient,
  row: QueuedJobRow,
): Promise<"restored" | "already_queued" | "failure"> {
  const jobId = row.id
  const inReady = await redis.send("ZSCORE", [READY_KEY, jobId])
  const inProcessing = await redis.send("ZSCORE", [PROCESSING_KEY, jobId])
  if (inReady != null || inProcessing != null) {
    return "already_queued"
  }

  const priority = (row.priority ?? "normal") as PushJobPayload["priority"]
  const availableAtMs = availableAtMsFromRow(row)
  const score = String(pushQueueScore(priority ?? "normal", availableAtMs))
  const job = buildRedisPayload(row)

  if (!job.token) {
    return "failure"
  }

  try {
    await redis.send("SET", [PAYLOAD_PREFIX + jobId, JSON.stringify(job), "EX", "86400"])
    const added = await redis.send("ZADD", [READY_KEY, "NX", score, jobId])
    if (added === 0 || added === "0") {
      return "already_queued"
    }
    return "restored"
  } catch {
    return "failure"
  }
}

/**
 * Re-enqueue PostgreSQL `queued` push jobs that are missing from Redis ready/processing.
 * Safe for concurrent workers via a short-lived Redis lock (only one reconciler at a time).
 */
export async function reconcileQueuedPushJobsFromPostgres(
  sql: SQL,
  redis: RedisClient,
  options: PushQueueReconcileOptions = {},
): Promise<PushQueueReconcileMetrics> {
  const batchSize = options.batchSize ?? DEFAULT_BATCH_SIZE
  const lockTtlMs = options.lockTtlMs ?? 30_000
  const workerId = options.workerId ?? `worker:${process.pid}:${Date.now()}`

  const metrics: PushQueueReconcileMetrics = {
    scanned: 0,
    restored: 0,
    skippedAlreadyQueued: 0,
    failures: 0,
  }

  const locked = await acquirePushReconcileLock(redis, workerId, lockTtlMs)
  if (!locked) {
    return metrics
  }

  try {
    let afterId: string | null = null
    for (;;) {
      const rows: QueuedJobRow[] = afterId
        ? await sql`
            select id, priority, payload, updated_at, attempts, max_attempts, idempotency_key, push_token_id, correlation_id
            from push_delivery_jobs
            where status = 'queued' and id > ${afterId}::uuid
            order by id
            limit ${batchSize}
          `
        : await sql`
            select id, priority, payload, updated_at, attempts, max_attempts, idempotency_key, push_token_id, correlation_id
            from push_delivery_jobs
            where status = 'queued'
            order by id
            limit ${batchSize}
          `

      if (rows.length === 0) {
        break
      }

      for (const row of rows) {
        metrics.scanned += 1
        const outcome = await restoreQueuedPushJobToRedis(redis, row)
        if (outcome === "restored") {
          metrics.restored += 1
        } else if (outcome === "already_queued") {
          metrics.skippedAlreadyQueued += 1
        } else {
          metrics.failures += 1
        }
      }

      afterId = String(rows[rows.length - 1]!.id)
      if (rows.length < batchSize) {
        break
      }
    }
  } finally {
    await releasePushReconcileLock(redis, workerId)
  }

  if (metrics.restored > 0 || metrics.failures > 0) {
    log("info", "push queue reconcile complete", metrics)
  }

  return metrics
}