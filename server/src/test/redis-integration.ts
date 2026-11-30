import { RedisClient } from "bun"

export async function redisIntegrationAvailable(url = process.env.REDIS_URL ?? "redis://127.0.0.1:6379"): Promise<boolean> {
  try {
    const client = new RedisClient(url)
    const pong = await client.ping()
    client.close()
    return pong === "PONG"
  } catch {
    return false
  }
}

export function requireRedisIntegration(url?: string): boolean {
  return process.env.SKIP_REDIS_INTEGRATION !== "true"
}