import { RedisClient } from "bun"

import { env } from "../config"

const EMAIL_READY_KEY = "mmk:email:ready"
const EMAIL_DEAD_KEY = "mmk:email:dead"
const PUSH_READY_KEY = "mmk:push:ready"
const PUSH_PROCESSING_KEY = "mmk:push:processing"
const PUSH_DEAD_KEY = "mmk:push:dead"

let client: RedisClient | null = null

function redis(): RedisClient {
  client ??= new RedisClient(env.REDIS_URL)
  return client
}

async function sortedSetSize(key: string): Promise<number | null> {
  try {
    const raw = await redis().send("ZCARD", [key])
    const size = Number(raw)
    return Number.isFinite(size) ? size : 0
  } catch {
    return null
  }
}

export async function getRedisQueueDepths() {
  const [emailReady, emailDead, pushReady, pushProcessing, pushDead] = await Promise.all([
    sortedSetSize(EMAIL_READY_KEY),
    sortedSetSize(EMAIL_DEAD_KEY),
    sortedSetSize(PUSH_READY_KEY),
    sortedSetSize(PUSH_PROCESSING_KEY),
    sortedSetSize(PUSH_DEAD_KEY),
  ])

  const metricsAvailable =
    emailReady !== null &&
    emailDead !== null &&
    pushReady !== null &&
    pushProcessing !== null &&
    pushDead !== null

  return {
    available: metricsAvailable,
    email: {
      ready: emailReady ?? 0,
      dead: emailDead ?? 0,
    },
    push: {
      ready: pushReady ?? 0,
      processing: pushProcessing ?? 0,
      dead: pushDead ?? 0,
    },
    checkedAt: new Date().toISOString(),
  }
}