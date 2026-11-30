import { RedisClient, SQL } from "bun"

import { createPushProvider } from "../push/provider"
import { log } from "../logger"
import type { PushJobPayload } from "../push/provider"

const READY_KEY = "mmk:push:ready"
const PAYLOAD_PREFIX = "mmk:push:payload:"
const DEAD_KEY = "mmk:push:dead"

export async function runPushWorker(options: {
  redisUrl: string
  postgresUrl: string
  pushProvider: "console" | "fcm"
  concurrency: number
  stopping: () => boolean
}): Promise<void> {
  const redis = new RedisClient(options.redisUrl)
  const sql = new SQL(options.postgresUrl)
  const provider = createPushProvider(options.pushProvider)

  async function once(): Promise<boolean> {
    const popped = await redis.send("ZPOPMIN", [READY_KEY])
    const values = Array.isArray(popped) ? popped : []
    if (values.length === 0) {
      return false
    }
    const id = String(values[0])
    const raw = await redis.get(PAYLOAD_PREFIX + id)
    if (!raw) {
      return true
    }
    const job = JSON.parse(raw) as PushJobPayload
    await sql`update push_delivery_jobs set status = 'processing', attempts = attempts + 1, updated_at = now() where id = ${job.pushJobId}::uuid`
    try {
      const result = await provider.send(job)
      if (result.invalidToken) {
        await sql`update user_device_push_tokens set active = false, updated_at = now() where id = ${job.pushTokenId}::uuid`
        await sql`update push_delivery_jobs set status = 'failed', last_error = 'Invalid token.', updated_at = now() where id = ${job.pushJobId}::uuid`
        await redis.del(PAYLOAD_PREFIX + id)
        return true
      }
      if (!result.ok) {
        throw new Error(result.error ?? "push failed")
      }
      await sql`update push_delivery_jobs set status = 'sent', last_error = null, updated_at = now() where id = ${job.pushJobId}::uuid`
      await redis.del(PAYLOAD_PREFIX + id)
      log("info", "push job processed", { jobId: job.id, platform: job.platform })
      return true
    } catch (error) {
      const message = error instanceof Error ? error.message : "push failed"
      const nextAttempt = job.attempt + 1
      if (nextAttempt >= job.maxAttempts) {
        await redis.send("LPUSH", [DEAD_KEY, id])
        await sql`update push_delivery_jobs set status = 'dead', last_error = ${message.slice(0, 500)}, updated_at = now() where id = ${job.pushJobId}::uuid`
        log("error", "push job dead-lettered", { jobId: job.id })
      } else {
        const delay = Math.min(60_000, 1000 * 2 ** nextAttempt)
        const payload: PushJobPayload = { ...job, attempt: nextAttempt }
        await redis.set(PAYLOAD_PREFIX + id, JSON.stringify(payload))
        await redis.send("ZADD", [READY_KEY, String(Date.now() + delay), id])
        await sql`update push_delivery_jobs set status = 'queued', last_error = ${message.slice(0, 500)}, updated_at = now() where id = ${job.pushJobId}::uuid`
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
  await Promise.all(workers)
  redis.close()
}