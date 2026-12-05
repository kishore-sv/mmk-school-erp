import { RedisClient } from "bun"

const HEARTBEAT_KEY = "mmk:worker:heartbeat"
const HEARTBEAT_TTL_SECONDS = 30
const HEARTBEAT_INTERVAL_MS = 10_000

export async function runWorkerHeartbeat(options: {
  redisUrl: string
  emailProvider: string
  pushProvider: string
  stopping: () => boolean
}): Promise<void> {
  const redis = new RedisClient(options.redisUrl)
  const readyAt = new Date().toISOString()

  async function beat(): Promise<void> {
    const payload = JSON.stringify({
      readyAt,
      lastBeatAt: new Date().toISOString(),
      emailProvider: options.emailProvider,
      pushProvider: options.pushProvider,
    })
    await redis.send("SET", [HEARTBEAT_KEY, payload, "EX", String(HEARTBEAT_TTL_SECONDS)])
  }

  try {
    await beat()
    while (!options.stopping()) {
      await new Promise((resolve) => setTimeout(resolve, HEARTBEAT_INTERVAL_MS))
      if (options.stopping()) {
        break
      }
      await beat()
    }
  } finally {
    try {
      await redis.send("DEL", [HEARTBEAT_KEY])
    } catch {
      // ignore cleanup errors on shutdown
    }
    redis.close()
  }
}