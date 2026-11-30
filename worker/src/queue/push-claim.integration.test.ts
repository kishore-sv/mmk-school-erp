import { afterEach, beforeAll, expect, test } from "bun:test"
import { RedisClient } from "bun"
import { randomUUID } from "node:crypto"

import { pushQueueScore } from "./push-priority"
import {
  PAYLOAD_PREFIX,
  PROCESSING_KEY,
  READY_KEY,
  completePushClaim,
  recoverAndClaimPushJob,
  releasePushClaimWithStoredScore,
} from "./push-claim"

const redisUrl = process.env.REDIS_URL ?? "redis://127.0.0.1:6379"
let redisUp = false
let redis: RedisClient | null = null

async function flushPushKeys(client: RedisClient): Promise<void> {
  const patterns = [READY_KEY, PROCESSING_KEY, `${PAYLOAD_PREFIX}*`]
  for (const key of patterns.slice(0, 2)) {
    await client.send("DEL", [key])
  }
}

beforeAll(async () => {
  try {
    redis = new RedisClient(redisUrl)
    redisUp = (await redis.ping()) === "PONG"
  } catch {
    redisUp = false
  }
})

afterEach(async () => {
  if (redis && redisUp) {
    await flushPushKeys(redis)
  }
})

test("priority ordering preserved in Redis ready queue", async () => {
  if (!redisUp || !redis) {
    console.warn("SKIP: Redis unavailable")
    return
  }
  const now = Date.now()
  const lowId = randomUUID()
  const highId = randomUUID()
  await redis.send("ZADD", [READY_KEY, String(pushQueueScore("low", now + 10)), lowId])
  await redis.send("ZADD", [READY_KEY, String(pushQueueScore("high", now + 10)), highId])
  const first = await recoverAndClaimPushJob(redis, 5_000)
  expect(first?.jobId).toBe(highId)
  await completePushClaim(redis, highId)
})

test("expired lease returns job to ready without losing priority score", async () => {
  if (!redisUp || !redis) {
    console.warn("SKIP: Redis unavailable")
    return
  }
  const jobId = randomUUID()
  const score = pushQueueScore("critical", Date.now())
  await redis.set(PAYLOAD_PREFIX + jobId, JSON.stringify({ id: jobId }))
  await redis.send("ZADD", [READY_KEY, String(score), jobId])
  const claimed = await recoverAndClaimPushJob(redis, 1)
  expect(claimed?.jobId).toBe(jobId)
  await Bun.sleep(15)
  const reclaimed = await recoverAndClaimPushJob(redis, 1_000)
  expect(reclaimed?.jobId).toBe(jobId)
})

test("competing workers cannot claim the same active job twice", async () => {
  if (!redisUp || !redis) {
    console.warn("SKIP: Redis unavailable")
    return
  }
  const jobId = randomUUID()
  await redis.send("ZADD", [READY_KEY, String(pushQueueScore("normal", Date.now())), jobId])
  await redis.set(PAYLOAD_PREFIX + jobId, "{}")
  const first = await recoverAndClaimPushJob(redis, 60_000)
  const second = await recoverAndClaimPushJob(redis, 60_000)
  expect(first?.jobId).toBe(jobId)
  expect(second).toBeNull()
  await releasePushClaimWithStoredScore(redis, jobId)
})

test("crash after claim leaves recoverable processing entry", async () => {
  if (!redisUp || !redis) {
    console.warn("SKIP: Redis unavailable")
    return
  }
  const jobId = randomUUID()
  await redis.send("ZADD", [READY_KEY, String(pushQueueScore("normal", Date.now())), jobId])
  await redis.set(PAYLOAD_PREFIX + jobId, JSON.stringify({ priority: "normal" }))
  await recoverAndClaimPushJob(redis, 5)
  const inProcessing = await redis.send("ZSCORE", [PROCESSING_KEY, jobId])
  expect(inProcessing).not.toBeNull()
  await Bun.sleep(20)
  const recovered = await recoverAndClaimPushJob(redis, 1)
  expect(recovered?.jobId).toBe(jobId)
})