import { afterEach, beforeAll, expect, test } from "bun:test"
import { RedisClient, SQL } from "bun"
import { randomUUID } from "node:crypto"

import type { PushJobPayload } from "../push/provider"
import type { PushProvider } from "../push/provider"
import {
  finalizeProviderAcceptedJob,
  processClaimedPushJob,
  recordProviderAcceptedBeforeDb,
} from "./push-job-lifecycle"
import { PAYLOAD_PREFIX, READY_KEY, completePushClaim } from "./push-claim"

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
      pgUp = true
    } catch {
      pgUp = false
    }
  }
})

afterEach(async () => {
  if (!redis || !redisUp) {
    return
  }
  await redis.send("DEL", [READY_KEY])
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

test("provider-accepted recovery marks PostgreSQL sent without a second FCM send", async () => {
  if (!redisUp || !redis || !pgUp || !sql) {
    console.warn("SKIP: Redis/Postgres unavailable")
    return
  }

  const recipientId = randomUUID()
  const [tokenRow] = await sql`
    INSERT INTO user_device_push_tokens (school_id, recipient_kind, recipient_id, platform, token)
    VALUES (NULL, 'school_admin', ${recipientId}::uuid, 'android', ${`tok-${randomUUID()}`})
    RETURNING id
  `
  const pushTokenId = String(tokenRow.id)
  const pushJobId = randomUUID()
  await sql`
    INSERT INTO push_delivery_jobs (id, push_token_id, status, idempotency_key, payload, priority)
    VALUES (
      ${pushJobId}::uuid,
      ${pushTokenId}::uuid,
      'processing',
      ${`test:${pushJobId}`},
      ${JSON.stringify({
        token: "test-token",
        platform: "android",
        title: "T",
        body: "B",
        pushTokenId,
        availableAtMs: 1_700_000_000_000,
      })}::jsonb,
      'high'
    )
  `

  await recordProviderAcceptedBeforeDb(redis, pushJobId, "fcm-msg-accepted")

  let providerSends = 0
  const provider: PushProvider = {
    async send() {
      providerSends += 1
      throw new Error("FCM must not be called when provider acceptance is already durable")
    },
  }

  const job = sampleJob(pushJobId, pushTokenId)
  await redis.set(PAYLOAD_PREFIX + pushJobId, JSON.stringify(job))

  const outcome = await processClaimedPushJob({ sql, redis, provider }, pushJobId, job)
  expect(outcome).toBe("done")
  expect(providerSends).toBe(0)

  const [row] = await sql`select status, provider_message_id from push_delivery_jobs where id = ${pushJobId}::uuid`
  expect(row.status).toBe("sent")
  expect(row.provider_message_id).toBe("fcm-msg-accepted")
  await completePushClaim(redis, pushJobId)
})

test("finalize does not overwrite an existing sent row", async () => {
  if (!redisUp || !redis || !pgUp || !sql) {
    console.warn("SKIP: Redis/Postgres unavailable")
    return
  }

  const pushJobId = randomUUID()
  const recipientId = randomUUID()
  const [tokenRow] = await sql`
    INSERT INTO user_device_push_tokens (school_id, recipient_kind, recipient_id, platform, token)
    VALUES (NULL, 'school_admin', ${recipientId}::uuid, 'android', ${`tok-${randomUUID()}`})
    RETURNING id
  `
  await sql`
    INSERT INTO push_delivery_jobs (id, push_token_id, status, idempotency_key, payload, provider_message_id)
    VALUES (
      ${pushJobId}::uuid,
      ${String(tokenRow.id)}::uuid,
      'sent',
      ${`sent:${pushJobId}`},
      '{}'::jsonb,
      'existing-msg'
    )
  `
  await recordProviderAcceptedBeforeDb(redis, pushJobId, "new-msg")
  const result = await finalizeProviderAcceptedJob(sql, redis, pushJobId, pushJobId, "new-msg")
  expect(result.status).toBe("sent")
  if (result.status === "sent") {
    expect(result.alreadyComplete).toBe(true)
  }
  const [row] = await sql`select provider_message_id from push_delivery_jobs where id = ${pushJobId}::uuid`
  expect(row.provider_message_id).toBe("existing-msg")
})