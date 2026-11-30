import { RedisClient, SQL } from "bun"

import { createPushProvider } from "../push/provider"
import { log } from "../logger"
import type { PushJobPayload } from "../push/provider"
import {
  PAYLOAD_PREFIX,
  PROCESSING_KEY,
  READY_KEY,
  completePushClaim,
  recoverAndClaimPushJob,
  releasePushClaimWithStoredScore,
} from "./push-claim"
import { processClaimedPushJob, reschedulePushJob } from "./push-job-lifecycle"
import { reconcileQueuedPushJobsFromPostgres } from "./push-queue-reconcile"
import { pushQueueScore } from "./push-priority"

const DEAD_KEY = "mmk:push:dead"
const DEFAULT_LEASE_MS = 120_000
const DEFAULT_RECONCILE_INTERVAL_MS = 60_000

export type PushWorkerOptions = {
  redisUrl: string
  postgresUrl: string
  pushProvider: "console" | "fcm"
  concurrency: number
  leaseMs?: number
  reconcileIntervalMs?: number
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
    const payload = JSON.parse(payloadRaw) as PushJobPayload & { availableAtMs?: number }
    const priority = payload.priority ?? row.priority ?? "normal"
    await sql`update push_delivery_jobs set status = 'queued', updated_at = now() where id = ${jobId}::uuid and status = 'processing'`
    const inProcessing = await redis.send("ZSCORE", [PROCESSING_KEY, jobId])
    if (inProcessing == null) {
      const availableAt =
        typeof payload.availableAtMs === "number" ? payload.availableAtMs : Date.now()
      await redis.send("ZADD", [READY_KEY, "NX", String(pushQueueScore(priority, availableAt)), jobId])
    }
  }
}

export async function runPushWorker(options: PushWorkerOptions): Promise<void> {
  const redis = new RedisClient(options.redisUrl)
  const sql = new SQL(options.postgresUrl)
  const provider = createPushProvider(options.pushProvider)
  const leaseMs = options.leaseMs ?? DEFAULT_LEASE_MS
  const reconcileIntervalMs = options.reconcileIntervalMs ?? DEFAULT_RECONCILE_INTERVAL_MS
  const inFlight = new Set<string>()

  const runReconcile = async () => {
    await reconcileStaleProcessingJobs(sql, redis, leaseMs)
    await reconcileQueuedPushJobsFromPostgres(sql, redis)
  }

  await runReconcile()

  const reconcileLoop = (async () => {
    while (!options.stopping()) {
      await Bun.sleep(reconcileIntervalMs)
      if (options.stopping()) {
        break
      }
      try {
        await runReconcile()
      } catch (error) {
        log("error", "push reconcile failed", {
          error: error instanceof Error ? error.message : "unknown",
        })
      }
    }
  })()

  const deps = { sql, redis, provider }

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
    try {
      const outcome = await processClaimedPushJob(deps, id, job)
      inFlight.delete(id)
      if (outcome === "done") {
        log("info", "push job processed", { jobId: job.id, platform: job.platform })
      }
      if (outcome === "dead") {
        await redis.send("LPUSH", [DEAD_KEY, id])
        log("error", "push job dead-lettered (permanent)", { jobId: job.id })
      }
      return true
    } catch (error) {
      const message = error instanceof Error ? error.message : "push failed"
      const reschedule = await reschedulePushJob(deps, id, job, message)
      inFlight.delete(id)
      if (reschedule === "dead") {
        await redis.send("LPUSH", [DEAD_KEY, id])
        log("error", "push job dead-lettered", { jobId: job.id })
      } else {
        log("warn", "push job rescheduled", { jobId: job.id, attempt: job.attempt + 1, error: message })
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

  await Promise.all([reconcileLoop, ...workers])

  for (const jobId of inFlight) {
    await releasePushClaimWithStoredScore(redis, jobId)
    log("info", "push job released on shutdown", { jobId })
  }
  redis.close()
}