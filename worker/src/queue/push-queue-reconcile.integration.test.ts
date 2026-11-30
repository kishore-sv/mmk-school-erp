import { afterAll, beforeAll, expect, test } from "bun:test"
import { RedisClient, SQL } from "bun"
import { randomUUID } from "node:crypto"
import { spawnSync } from "node:child_process"
import path from "node:path"
import { fileURLToPath } from "node:url"

const workerDir = path.dirname(fileURLToPath(import.meta.url))
const serverRoot = path.resolve(workerDir, "../../../server")

import { pushQueueScore } from "./push-priority"
import { PAYLOAD_PREFIX, PROCESSING_KEY, READY_KEY } from "./push-claim"
import { reconcileQueuedPushJobsFromPostgres } from "./push-queue-reconcile"

const redisUrl = process.env.REDIS_URL ?? "redis://127.0.0.1:6379"

let redis: RedisClient | null = null
let sql: SQL | null = null
let redisUp = false
let pgUp = false

beforeAll(async () => {
  const { ensurePostgresDatabase, resolveTestPostgresUrl } = await import(
    `${serverRoot}/src/db/postgres-test.ts`
  )
  process.env.NODE_ENV = "test"
  process.env.POSTGRES_URL = resolveTestPostgresUrl(process.env)
  await ensurePostgresDatabase(process.env.POSTGRES_URL)
  const migrated = spawnSync("bun", ["src/db/migrate.ts"], {
    cwd: serverRoot,
    env: process.env,
    encoding: "utf8",
  })
  if (migrated.status !== 0) {
    throw new Error(migrated.stderr || migrated.stdout || "Migration failed.")
  }

  try {
    redis = new RedisClient(redisUrl)
    redisUp = (await redis.ping()) === "PONG"
  } catch {
    redisUp = false
  }
  try {
    sql = new SQL(process.env.POSTGRES_URL!)
    await sql`select 1`
    pgUp = true
  } catch {
    pgUp = false
  }
})

afterAll(async () => {
  if (redis && redisUp) {
    await redis.send("DEL", [READY_KEY, PROCESSING_KEY])
    redis.close()
  }
  sql?.close()
})

test("reconcile restores flushed Redis jobs with priority ordering and without duplicates", async () => {
  if (!redisUp || !redis || !pgUp || !sql) {
    console.warn("SKIP: Redis/Postgres unavailable")
    return
  }

  await redis.send("DEL", [READY_KEY, PROCESSING_KEY])

  const recipientId = randomUUID()
  const [tokenRow] = await sql`
    INSERT INTO user_device_push_tokens (school_id, recipient_kind, recipient_id, platform, token)
    VALUES (NULL, 'school_admin', ${recipientId}::uuid, 'android', ${`tok-${randomUUID()}`})
    RETURNING id
  `
  const pushTokenId = String(tokenRow.id)
  const token = `tok-${randomUUID()}`

  const idSuffix = randomUUID()
  const lowId = randomUUID()
  const highId = randomUUID()
  const base = Date.now()
  for (const [id, priority, availableAtMs] of [
    [lowId, "low", base + 100],
    [highId, "high", base + 200],
  ] as const) {
    await sql!`
      INSERT INTO push_delivery_jobs (id, push_token_id, status, idempotency_key, payload, priority)
      VALUES (
        ${id}::uuid,
        ${pushTokenId}::uuid,
        'queued',
        ${`reconcile:${idSuffix}:${id}`},
        ${JSON.stringify({
          token,
          platform: "android",
          title: "T",
          body: "B",
          pushTokenId,
          priority,
          availableAtMs,
          idempotencyKey: `reconcile:${idSuffix}:${id}`,
          maxAttempts: 5,
        })}::jsonb,
        ${priority}
      )
    `
    await redis!.send("ZADD", [READY_KEY, String(pushQueueScore(priority, availableAtMs)), id])
    await redis!.set(PAYLOAD_PREFIX + id, JSON.stringify({ id, priority, availableAtMs }))
  }

  const sentId = randomUUID()
  await sql`
    INSERT INTO push_delivery_jobs (id, push_token_id, status, idempotency_key, payload, priority)
    VALUES (${sentId}::uuid, ${pushTokenId}::uuid, 'sent', ${`sent:${sentId}`}, '{}'::jsonb, 'normal')
  `
  const deadId = randomUUID()
  await sql`
    INSERT INTO push_delivery_jobs (id, push_token_id, status, idempotency_key, payload, priority)
    VALUES (${deadId}::uuid, ${pushTokenId}::uuid, 'dead', ${`dead:${deadId}`}, '{}'::jsonb, 'normal')
  `

  expect(await redis.send("ZCARD", [READY_KEY])).toBe(2)

  await redis.send("DEL", [READY_KEY])
  for (const id of [lowId, highId, sentId, deadId]) {
    await redis.del(PAYLOAD_PREFIX + id)
  }

  expect(await redis.send("ZCARD", [READY_KEY])).toBe(0)

  await reconcileQueuedPushJobsFromPostgres(sql, redis)
  expect(await redis.send("ZSCORE", [READY_KEY, highId])).not.toBeNull()
  expect(await redis.send("ZSCORE", [READY_KEY, lowId])).not.toBeNull()
  expect(await redis.send("ZCARD", [READY_KEY])).toBeGreaterThanOrEqual(2)

  const highScore = Number(await redis.send("ZSCORE", [READY_KEY, highId]))
  const lowScore = Number(await redis.send("ZSCORE", [READY_KEY, lowId]))
  expect(highScore).toBeLessThan(lowScore)

  const dup = await reconcileQueuedPushJobsFromPostgres(sql, redis)
  expect(dup.restored).toBe(0)
  expect(await redis.send("ZSCORE", [READY_KEY, highId])).not.toBeNull()
  expect(await redis.send("ZSCORE", [READY_KEY, lowId])).not.toBeNull()
  expect(await redis.send("ZSCORE", [READY_KEY, sentId])).toBeNull()
  expect(await redis.send("ZSCORE", [READY_KEY, deadId])).toBeNull()
})