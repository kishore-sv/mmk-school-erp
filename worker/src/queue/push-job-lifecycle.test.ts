import { afterEach, beforeAll, expect, test } from "bun:test"
import { RedisClient, SQL } from "bun"
import { randomUUID } from "node:crypto"

import type { PushJobPayload } from "../push/provider"
import type { PushProvider } from "../push/provider"
import {
  PROVIDER_ACCEPTED_PREFIX,
  clearProviderAcceptanceCache,
  finalizeProviderAcceptedJob,
  persistPushJobSent,
  processClaimedPushJob,
  readPendingProviderAcceptance,
  recordProviderAcceptanceDurable,
} from "./push-job-lifecycle"
import { PAYLOAD_PREFIX, completePushClaim } from "./push-claim"

const redisUrl = process.env.REDIS_URL ?? "redis://127.0.0.1:6379"

let redisUp = false
let pgUp = false
let redis: RedisClient | null = null
let sql: SQL | null = null

beforeAll(async () => {
  try {
    redis = new RedisClient(redisUrl)
    redisUp = (await redis.ping()) === "PONG"
  } catch {
    redisUp = false
  }

  const postgresUrl = process.env.POSTGRES_URL?.trim()
  if (postgresUrl) {
    try {
      sql = new SQL(postgresUrl)
      await sql`select 1`
      const { spawnSync } = await import("node:child_process")
      const path = await import("node:path")
      const { fileURLToPath } = await import("node:url")
      const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../server")
      const migrated = spawnSync("bun", ["src/db/migrate.ts"], {
        cwd: serverRoot,
        env: { ...process.env, POSTGRES_URL: postgresUrl, NODE_ENV: "test" },
        encoding: "utf8",
      })
      if (migrated.status !== 0) {
        throw new Error(migrated.stderr || migrated.stdout || "migrate failed")
      }
      const cols = await sql`
        select column_name from information_schema.columns
        where table_name = 'push_delivery_jobs' and column_name = 'provider_accepted_at'
      `
      pgUp = cols.length > 0
    } catch {
      pgUp = false
    }
  }
})

afterEach(async () => {
  if (!redis || !redisUp) {
    return
  }
  await redis.send("DEL", [`${PROVIDER_ACCEPTED_PREFIX}*`]).catch(() => undefined)
})

function sampleJob(pushJobId: string, pushTokenId: string): PushJobPayload {
  return {
    id: pushJobId,
    pushJobId,
    pushTokenId,
    token: "test-token",
    platform: "android",
    title: "T",
    body: "B",
    idempotencyKey: `idem:${pushJobId}`,
    attempt: 0,
    maxAttempts: 5,
    priority: "normal",
  }
}

async function insertTokenAndJob(): Promise<{ pushJobId: string; pushTokenId: string }> {
  const recipientId = randomUUID()
  const [tokenRow] = await sql!`
    INSERT INTO user_device_push_tokens (school_id, recipient_kind, recipient_id, platform, token)
    VALUES (NULL, 'school_admin', ${recipientId}::uuid, 'android', ${`tok-${randomUUID()}`})
    RETURNING id
  `
  const pushTokenId = String(tokenRow.id)
  const pushJobId = randomUUID()
  await sql!`
    INSERT INTO push_delivery_jobs (id, push_token_id, status, idempotency_key, payload, priority)
    VALUES (
      ${pushJobId}::uuid,
      ${pushTokenId}::uuid,
      'queued',
      ${`test:${pushJobId}`},
      '{}'::jsonb,
      'normal'
    )
  `
  return { pushJobId, pushTokenId }
}

test("1. FCM accepts and PostgreSQL updates successfully", async () => {
  if (!redisUp || !redis || !pgUp || !sql) {
    console.warn("SKIP: Redis/Postgres/migration unavailable")
    return
  }
  const { pushJobId, pushTokenId } = await insertTokenAndJob()
  let sends = 0
  const provider: PushProvider = {
    async send() {
      sends += 1
      return { ok: true, providerMessageId: "fcm-ok-1" }
    },
  }
  const job = sampleJob(pushJobId, pushTokenId)
  await redis.set(PAYLOAD_PREFIX + pushJobId, JSON.stringify(job))
  const outcome = await processClaimedPushJob({ sql, redis, provider }, pushJobId, job)
  expect(outcome).toBe("done")
  expect(sends).toBe(1)
  const [row] = await sql`select status, provider_message_id, provider_accepted_at from push_delivery_jobs where id = ${pushJobId}::uuid`
  expect(row.status).toBe("sent")
  expect(row.provider_message_id).toBe("fcm-ok-1")
  await completePushClaim(redis, pushJobId)
})

test("2. FCM accepts but PostgreSQL sent update fails — durable acceptance in PG", async () => {
  if (!redisUp || !redis || !pgUp || !sql) {
    console.warn("SKIP")
    return
  }
  const { pushJobId } = await insertTokenAndJob()
  await sql`update push_delivery_jobs set status = 'processing' where id = ${pushJobId}::uuid`
  const recorded = await recordProviderAcceptanceDurable(sql, redis, pushJobId, pushJobId, "fcm-partial-1")
  expect(recorded).toBe(true)
  const [row] = await sql`
    select provider_accepted_at, provider_message_id, status from push_delivery_jobs where id = ${pushJobId}::uuid
  `
  expect(row.provider_accepted_at).not.toBeNull()
  expect(row.provider_message_id).toBe("fcm-partial-1")
  expect(row.status).toBe("processing")
  const sentAttempt = await persistPushJobSent(sql, pushJobId, "fcm-partial-1")
  expect(sentAttempt.status).toBe("sent")
})

test("3. Redis loses provider-accepted marker — PostgreSQL recovery", async () => {
  if (!redisUp || !redis || !pgUp || !sql) {
    console.warn("SKIP")
    return
  }
  const { pushJobId, pushTokenId } = await insertTokenAndJob()
  await recordProviderAcceptanceDurable(sql, redis, pushJobId, pushJobId, "fcm-pg-durable")
  await clearProviderAcceptanceCache(redis, pushJobId)
  const pending = await readPendingProviderAcceptance(sql, redis, pushJobId, pushJobId)
  expect(pending?.source).toBe("postgres")
  expect(pending?.providerMessageId).toBe("fcm-pg-durable")
})

test("4. Worker restarts and recovers job without resending FCM", async () => {
  if (!redisUp || !redis || !pgUp || !sql) {
    console.warn("SKIP")
    return
  }
  const { pushJobId, pushTokenId } = await insertTokenAndJob()
  await sql`update push_delivery_jobs set status = 'processing' where id = ${pushJobId}::uuid`
  await recordProviderAcceptanceDurable(sql, redis, pushJobId, pushJobId, "fcm-restart")
  let sends = 0
  const provider: PushProvider = {
    async send() {
      sends += 1
      throw new Error("FCM must not run when PG acceptance exists")
    },
  }
  const job = sampleJob(pushJobId, pushTokenId)
  const outcome = await processClaimedPushJob({ sql, redis, provider }, pushJobId, job)
  expect(outcome).toBe("done")
  expect(sends).toBe(0)
  const [row] = await sql`select status from push_delivery_jobs where id = ${pushJobId}::uuid`
  expect(row.status).toBe("sent")
  await completePushClaim(redis, pushJobId)
})

test("5. Previously persisted provider acceptance prevents another FCM send", async () => {
  if (!redisUp || !redis || !pgUp || !sql) {
    console.warn("SKIP")
    return
  }
  const { pushJobId, pushTokenId } = await insertTokenAndJob()
  const recorded = await recordProviderAcceptanceDurable(sql, redis, pushJobId, pushJobId, "already-accepted")
  expect(recorded).toBe(true)
  let sends = 0
  const provider: PushProvider = {
    async send() {
      sends += 1
      return { ok: true, providerMessageId: "should-not-send" }
    },
  }
  const job = sampleJob(pushJobId, pushTokenId)
  const outcome = await processClaimedPushJob({ sql, redis, provider }, pushJobId, job)
  expect(outcome).toBe("done")
  expect(sends).toBe(0)
  await completePushClaim(redis, pushJobId)
})

test("finalize does not overwrite an existing sent row", async () => {
  if (!redisUp || !redis || !pgUp || !sql) {
    console.warn("SKIP")
    return
  }
  const { pushJobId, pushTokenId } = await insertTokenAndJob()
  await sql`
    update push_delivery_jobs
    set status = 'sent', provider_message_id = 'existing-msg'
    where id = ${pushJobId}::uuid
  `
  const result = await finalizeProviderAcceptedJob(sql, redis, pushJobId, pushJobId, "new-msg")
  expect(result.status).toBe("sent")
  if (result.status === "sent") {
    expect(result.alreadyComplete).toBe(true)
  }
  const [row] = await sql`select provider_message_id from push_delivery_jobs where id = ${pushJobId}::uuid`
  expect(row.provider_message_id).toBe("existing-msg")
})

test("persistPushJobSent success path", async () => {
  if (!pgUp || !sql) {
    console.warn("SKIP")
    return
  }
  const { pushJobId } = await insertTokenAndJob()
  const result = await persistPushJobSent(sql, pushJobId, "direct-persist")
  expect(result.status).toBe("sent")
})