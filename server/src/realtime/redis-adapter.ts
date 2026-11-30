import { createClient, type RedisClientType } from "redis"
import { createAdapter } from "@socket.io/redis-adapter"

import { env } from "../config"
import { log } from "../utils/logger"

let pubClient: RedisClientType | null = null
let subClient: RedisClientType | null = null

export async function createSocketRedisAdapter() {
  pubClient = createClient({ url: env.REDIS_URL })
  subClient = pubClient.duplicate()

  pubClient.on("error", (error) => {
    log("error", "socket redis pub client error", { error: error.message })
  })
  subClient.on("error", (error) => {
    log("error", "socket redis sub client error", { error: error.message })
  })

  await Promise.all([pubClient.connect(), subClient.connect()])
  log("info", "socket.io redis adapter connected")
  return createAdapter(pubClient, subClient)
}

export async function closeSocketRedisClients(): Promise<void> {
  const close = async (client: RedisClientType | null, label: string) => {
    if (!client?.isOpen) {
      return
    }
    try {
      await client.quit()
    } catch (error) {
      log("warn", "socket redis client close failed", {
        label,
        error: error instanceof Error ? error.message : "unknown",
      })
    }
  }
  await Promise.all([close(pubClient, "pub"), close(subClient, "sub")])
  pubClient = null
  subClient = null
}