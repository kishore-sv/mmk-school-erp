import { RedisClient } from "bun"

import { env } from "../../../config"

let client: RedisClient | null = null

export function transportRedis(): RedisClient {
  client ??= new RedisClient(env.REDIS_URL)
  return client
}