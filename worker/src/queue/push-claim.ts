import { RedisClient } from "bun"

import type { PushNotificationPriority } from "./push-priority"
import { pushQueueScore } from "./push-priority"

export const READY_KEY = "mmk:push:ready"
export const PROCESSING_KEY = "mmk:push:processing"
export const PAYLOAD_PREFIX = "mmk:push:payload:"
export const CLAIM_SCORE_PREFIX = "mmk:push:claim-score:"

const CLAIM_AND_RECOVER_LUA = `
local ready = KEYS[1]
local processing = KEYS[2]
local scorePrefix = ARGV[1]
local now = tonumber(ARGV[2])
local leaseUntil = tonumber(ARGV[3])

local expired = redis.call('ZRANGEBYSCORE', processing, '-inf', now)
for _, jobId in ipairs(expired) do
  local stored = redis.call('GET', scorePrefix .. jobId)
  if stored then
    redis.call('ZADD', ready, stored, jobId)
    redis.call('DEL', scorePrefix .. jobId)
  end
  redis.call('ZREM', processing, jobId)
end

local popped = redis.call('ZPOPMIN', ready)
if not popped or #popped == 0 then
  return nil
end
local jobId = popped[1]
local readyScore = popped[2]
redis.call('SET', scorePrefix .. jobId, readyScore)
redis.call('ZADD', processing, leaseUntil, jobId)
return {jobId, readyScore}
`

export type ClaimedPushJob = {
  jobId: string
  readyScore: number
}

export async function recoverAndClaimPushJob(
  redis: RedisClient,
  leaseMs: number,
): Promise<ClaimedPushJob | null> {
  const now = Date.now()
  const leaseUntil = now + leaseMs
  const result = await redis.send("EVAL", [
    CLAIM_AND_RECOVER_LUA,
    "2",
    READY_KEY,
    PROCESSING_KEY,
    CLAIM_SCORE_PREFIX,
    String(now),
    String(leaseUntil),
  ])
  if (!Array.isArray(result) || result.length < 2) {
    return null
  }
  return { jobId: String(result[0]), readyScore: Number(result[1]) }
}

export async function completePushClaim(redis: RedisClient, jobId: string): Promise<void> {
  await redis.send("ZREM", [PROCESSING_KEY, jobId])
  await redis.del(CLAIM_SCORE_PREFIX + jobId)
  await redis.del(PAYLOAD_PREFIX + jobId)
}

export async function releasePushClaim(
  redis: RedisClient,
  jobId: string,
  priority: PushNotificationPriority,
  availableAtMs: number,
): Promise<void> {
  const score = String(pushQueueScore(priority, availableAtMs))
  await redis.send("ZREM", [PROCESSING_KEY, jobId])
  await redis.del(CLAIM_SCORE_PREFIX + jobId)
  await redis.send("ZADD", [READY_KEY, score, jobId])
}

export async function releasePushClaimWithStoredScore(redis: RedisClient, jobId: string): Promise<void> {
  const stored = await redis.get(CLAIM_SCORE_PREFIX + jobId)
  const score = stored ?? String(pushQueueScore("normal", Date.now()))
  await redis.send("ZREM", [PROCESSING_KEY, jobId])
  await redis.del(CLAIM_SCORE_PREFIX + jobId)
  await redis.send("ZADD", [READY_KEY, score, jobId])
}

export async function extendPushClaimLease(redis: RedisClient, jobId: string, leaseMs: number): Promise<void> {
  await redis.send("ZADD", [PROCESSING_KEY, String(Date.now() + leaseMs), jobId])
}