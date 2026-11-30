import { RedisClient, SQL } from "bun"

import type { PushProvider } from "../push/provider"
import type { PushJobPayload } from "../push/provider"
import { PAYLOAD_PREFIX, completePushClaim, releasePushClaim } from "./push-claim"

export const PROVIDER_ACCEPTED_PREFIX = "mmk:push:provider-accepted:"
const PROVIDER_ACCEPTED_TTL_SECONDS = 86400

export type PushJobPersistResult =
  | { status: "sent"; alreadyComplete: boolean }
  | { status: "failed"; reason: string }
  | { status: "provider_accepted_db_failed"; providerMessageId: string }

export async function recordProviderAcceptedBeforeDb(
  redis: RedisClient,
  jobId: string,
  providerMessageId: string,
): Promise<void> {
  await redis.send("SET", [
    PROVIDER_ACCEPTED_PREFIX + jobId,
    providerMessageId,
    "EX",
    String(PROVIDER_ACCEPTED_TTL_SECONDS),
  ])
}

export async function readPendingProviderAcceptance(
  redis: RedisClient,
  jobId: string,
): Promise<string | null> {
  const value = await redis.get(PROVIDER_ACCEPTED_PREFIX + jobId)
  return value ?? null
}

export async function clearProviderAcceptanceRecord(redis: RedisClient, jobId: string): Promise<void> {
  await redis.del(PROVIDER_ACCEPTED_PREFIX + jobId)
}

/**
 * Marks a push job sent in PostgreSQL without clobbering an existing terminal success row.
 */
export async function persistPushJobSent(
  sql: SQL,
  pushJobId: string,
  providerMessageId: string | null,
): Promise<PushJobPersistResult> {
  const updated = await sql`
    update push_delivery_jobs
    set status = 'sent', last_error = null, provider_message_id = ${providerMessageId}, updated_at = now()
    where id = ${pushJobId}::uuid and status in ('queued', 'processing')
    returning id
  `
  if (updated.length > 0) {
    return { status: "sent", alreadyComplete: false }
  }

  const rows = await sql`select status from push_delivery_jobs where id = ${pushJobId}::uuid`
  if (rows[0]?.status === "sent") {
    return { status: "sent", alreadyComplete: true }
  }

  return { status: "failed", reason: "Could not mark push job sent." }
}

export async function finalizeProviderAcceptedJob(
  sql: SQL,
  redis: RedisClient,
  jobId: string,
  pushJobId: string,
  providerMessageId: string,
): Promise<PushJobPersistResult> {
  const result = await persistPushJobSent(sql, pushJobId, providerMessageId)
  if (result.status === "sent") {
    await clearProviderAcceptanceRecord(redis, jobId)
  }
  return result
}

export type ProcessPushJobDeps = {
  sql: SQL
  redis: RedisClient
  provider: PushProvider
}

export type ProcessPushJobResult = "done" | "rescheduled" | "dead" | "invalid_token"

/**
 * Provider acceptance is not device display. FCM delivery is at-least-once.
 */
export async function processClaimedPushJob(
  deps: ProcessPushJobDeps,
  redisJobId: string,
  job: PushJobPayload,
): Promise<ProcessPushJobResult> {
  const { sql, redis, provider } = deps

  const pendingProviderId = await readPendingProviderAcceptance(redis, redisJobId)
  if (pendingProviderId) {
    const recovery = await finalizeProviderAcceptedJob(sql, redis, redisJobId, job.pushJobId, pendingProviderId)
    if (recovery.status === "sent") {
      await completePushClaim(redis, redisJobId)
      return "done"
    }
    throw new Error(
      recovery.status === "failed" ? recovery.reason : "Provider accepted push but database persist failed.",
    )
  }

  await sql`update push_delivery_jobs set status = 'processing', attempts = attempts + 1, updated_at = now() where id = ${job.pushJobId}::uuid and status in ('queued', 'processing')`

  const result = await provider.send(job)
  if (result.invalidToken) {
    await sql`update user_device_push_tokens set active = false, updated_at = now() where id = ${job.pushTokenId}::uuid`
    await sql`update push_delivery_jobs set status = 'failed', last_error = 'Invalid token.', updated_at = now() where id = ${job.pushJobId}::uuid`
    await completePushClaim(redis, redisJobId)
    return "invalid_token"
  }

  if (!result.ok) {
    if (result.permanentError) {
      await sql`update push_delivery_jobs set status = 'dead', last_error = ${(result.error ?? "push failed").slice(0, 500)}, updated_at = now() where id = ${job.pushJobId}::uuid`
      await completePushClaim(redis, redisJobId)
      return "dead"
    }
    throw new Error(result.error ?? "push failed")
  }

  const persist = await persistPushJobSent(sql, job.pushJobId, result.providerMessageId ?? null)
  if (persist.status === "sent") {
    await clearProviderAcceptanceRecord(redis, redisJobId)
    await completePushClaim(redis, redisJobId)
    return "done"
  }

  await recordProviderAcceptedBeforeDb(redis, redisJobId, result.providerMessageId ?? "unknown")
  throw new Error("Provider accepted push; database persist failed.")
}

export async function reschedulePushJob(
  deps: ProcessPushJobDeps,
  redisJobId: string,
  job: PushJobPayload,
  errorMessage: string,
): Promise<ProcessPushJobResult> {
  const { sql, redis } = deps
  const nextAttempt = job.attempt + 1
  if (nextAttempt >= job.maxAttempts) {
    await sql`update push_delivery_jobs set status = 'dead', last_error = ${errorMessage.slice(0, 500)}, updated_at = now() where id = ${job.pushJobId}::uuid`
    await completePushClaim(redis, redisJobId)
    return "dead"
  }
  const delay = Math.min(60_000, 1000 * 2 ** nextAttempt)
  const payload: PushJobPayload = { ...job, attempt: nextAttempt }
  await redis.set(PAYLOAD_PREFIX + redisJobId, JSON.stringify(payload))
  const priority = job.priority ?? "normal"
  await releasePushClaim(redis, redisJobId, priority, Date.now() + delay)
  await sql`update push_delivery_jobs set status = 'queued', last_error = ${errorMessage.slice(0, 500)}, updated_at = now() where id = ${job.pushJobId}::uuid`
  return "rescheduled"
}