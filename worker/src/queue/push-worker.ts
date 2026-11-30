import { RedisClient, SQL } from "bun"

import { createPushProvider } from "../push/provider"
import { log } from "../logger"
import type { PushJobPayload } from "../push/provider"
import { pushQueueScore } from "./push-priority"
import {
  PAYLOAD_PREFIX,
  PROCESSING_KEY,
  READY_KEY,
  completePushClaim,
  recoverAndClaimPushJob,
  releasePushClaim,
  releasePushClaimWithStoredScore,
} from "./push-claim"

const DEAD_KEY = "mmk:push:dead"
const DEFAULT_LEASE_MS = 120_000

export type PushWorkerOptions = {
  redisUrl: string
  postgresUrl: string
  pushProvider: "console" | "fcm"
  concurrency: number
  leaseMs?: number
  stopping: () => boolean
}

async function reconcileStaleProcessingJobs(sql: SQL, redis: RedisClient, leaseMs: number): Promise<void> {
  const staleBefore = new Date(Date.now() - leaseMs).toISOString()
  const rows =
    await sql`select id, priority, payload from push_delivery_jobs where status = 'processing' and updated_at < ${staleBefore}::timestamptz`
  for (const row of rows) {
    const jobId = String(row.id)
    const payloadRaw = await redis.get(PAYLOAD_PREFIX + jobId)
    if (!payloadRaw) {
      await sql`update push_delivery_jobs set status = 'queued', updated_at = now() where id = ${jobId}::uuid and status = 'processing'`
      continue
    }
    const payload = JSON.parse(payloadRaw) as PushJobPayload
    const priority = payload.priority ?? row.priority ?? "normal"
    await sql`update push_delivery_jobs set status = 'queued', updated_at = now() where id = ${jobId}::uuid and status = 'processing'`
    const inProcessing = await redis.send("ZSCORE", [PROCESSING_KEY, jobId])
    if (inProcessing == null) {
      await redis.send("ZADD", [READY_KEY, String(pushQueueScore(priority, Date.now())), jobId])
    }
  }
}

export async function runPushWorker(options: PushWorkerOptions): Promise<void> {
  const redis = new RedisClient(options.redisUrl)
  const sql = new SQL(options.postgresUrl)
  const provider = createPushProvider(options.pushProvider)
  const leaseMs = options.leaseMs ?? DEFAULT_LEASE_MS
  const inFlight = new Set<string>()

  await reconcileStaleProcessingJobs(sql, redis, leaseMs)

  async function once(): Promise<boolean> {
    const claimed = await recoverAndClaimPushJob(redis, leaseMs)
    if (!claimed) {
      return false
    }
    const id = claimed.jobId
    const raw = await redis.get(PAYLOAD_PREFIX + id)
    if (!raw) {
      await completePushClaim(redis, id)
      return true
    }
    const job = JSON.parse(raw) as PushJobPayload
    inFlight.add(id)
    await sql`update push_delivery_jobs set status = 'processing', attempts = attempts + 1, updated_at = now() where id = ${job.pushJobId}::uuid and status in ('queued', 'processing')`
    try {
      const result = await provider.send(job)
      if (result.invalidToken) {
        await sql`update user_device_push_tokens set active = false, updated_at = now() where id = ${job.pushTokenId}::uuid`
        await sql`update push_delivery_jobs set status = 'failed', last_error = 'Invalid token.', updated_at = now() where id = ${job.pushJobId}::uuid`
        await completePushClaim(redis, id)
        inFlight.delete(id)
        return true
      }
      if (!result.ok) {
        if (result.permanentError) {
          await redis.send("LPUSH", [DEAD_KEY, id])
          await sql`update push_delivery_jobs set status = 'dead', last_error = ${(result.error ?? "push failed").slice(0, 500)}, updated_at = now() where id = ${job.pushJobId}::uuid`
          await completePushClaim(redis, id)
          inFlight.delete(id)
          log("error", "push job dead-lettered (permanent)", { jobId: job.id })
          return true
        }
        throw new Error(result.error ?? "push failed")
      }
      await sql`update push_delivery_jobs set status = 'sent', last_error = null, provider_message_id = ${result.providerMessageId ?? null}, updated_at = now() where id = ${job.pushJobId}::uuid`
      await completePushClaim(redis, id)
      inFlight.delete(id)
      log("info", "push job processed", { jobId: job.id, platform: job.platform })
      return true
    } catch (error) {
      const message = error instanceof Error ? error.message : "push failed"
      const nextAttempt = job.attempt + 1
      if (nextAttempt >= job.maxAttempts) {
        await redis.send("LPUSH", [DEAD_KEY, id])
        await sql`update push_delivery_jobs set status = 'dead', last_error = ${message.slice(0, 500)}, updated_at = now() where id = ${job.pushJobId}::uuid`
        await completePushClaim(redis, id)
        inFlight.delete(id)
        log("error", "push job dead-lettered", { jobId: job.id })
      } else {
        const delay = Math.min(60_000, 1000 * 2 ** nextAttempt)
        const payload: PushJobPayload = { ...job, attempt: nextAttempt }
        await redis.set(PAYLOAD_PREFIX + id, JSON.stringify(payload))
        const priority = job.priority ?? "normal"
        await releasePushClaim(redis, id, priority, Date.now() + delay)
        await sql`update push_delivery_jobs set status = 'queued', last_error = ${message.slice(0, 500)}, updated_at = now() where id = ${job.pushJobId}::uuid`
        inFlight.delete(id)
        log("warn", "push job rescheduled", { jobId: job.id, attempt: nextAttempt, delayMs: delay })
      }
      return true
    }
  }

  const workers = Array.from({ length: options.concurrency }, async () => {
    while (!options.stopping()) {
      const worked = await once()
      if (!worked) {
        await Bun.sleep(500)
      }
    }
  })

  const stopPromise = Promise.all(workers).then(async () => {
    for (const jobId of inFlight) {
      await releasePushClaimWithStoredScore(redis, jobId)
      log("info", "push job released on shutdown", { jobId })
    }
    redis.close()
  })

  await stopPromise
}