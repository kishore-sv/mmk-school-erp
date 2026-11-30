import { createClient, type RedisClientType } from "redis"

import { env } from "../../../config"
import { log } from "../../../utils/logger"

const STATE_PREFIX = "mmk:notif:ack:state:"
const CHANNEL_PREFIX = "mmk:notif:ack:signal:"

export type AckState = "waiting" | "acked" | "timeout"

let client: RedisClientType | null = null
let subscriber: RedisClientType | null = null

function stateKey(recipientRowId: string): string {
  return STATE_PREFIX + recipientRowId
}

function channelKey(recipientRowId: string): string {
  return CHANNEL_PREFIX + recipientRowId
}

async function redis(): Promise<RedisClientType> {
  if (!client) {
    client = createClient({ url: env.REDIS_URL })
    client.on("error", (error) => {
      log("warn", "ack coordination redis error", { message: error.message })
    })
    await client.connect()
  }
  return client
}

async function redisSubscriber(): Promise<RedisClientType> {
  if (!subscriber) {
    subscriber = createClient({ url: env.REDIS_URL })
    subscriber.on("error", () => undefined)
    await subscriber.connect()
  }
  return subscriber
}

const BEGIN_WAIT_LUA = `
local key = KEYS[1]
local waiting = ARGV[1]
local acked = ARGV[2]
local ttl = tonumber(ARGV[3])
local current = redis.call('GET', key)
if current == acked then
  return acked
end
redis.call('SET', key, waiting, 'EX', ttl)
return waiting
`

const RECORD_ACK_LUA = `
local key = KEYS[1]
local channel = KEYS[2]
local acked = ARGV[1]
local ackedTtl = tonumber(ARGV[2])
redis.call('SET', key, acked, 'EX', ackedTtl)
redis.call('PUBLISH', channel, '1')
return 1
`

const TIMEOUT_LUA = `
local key = KEYS[1]
local acked = ARGV[1]
local timeout = ARGV[2]
local current = redis.call('GET', key)
if current == acked then
  return acked
end
redis.call('SET', key, timeout, 'EX', 3600)
return timeout
`

export async function beginDeliveryAckWait(recipientRowId: string, timeoutMs: number): Promise<void> {
  const r = await redis()
  const ttlSeconds = Math.ceil(timeoutMs / 1000) + 120
  try {
    await r.eval(BEGIN_WAIT_LUA, {
      keys: [stateKey(recipientRowId)],
      arguments: ["waiting", "acked", String(ttlSeconds)],
    })
  } catch (error) {
    log("warn", "ack wait registration failed", {
      recipientRowId,
      error: error instanceof Error ? error.message : "unknown",
    })
  }
}

export async function recordSharedDeliveryAck(recipientRowId: string): Promise<void> {
  const r = await redis()
  try {
    await r.eval(RECORD_ACK_LUA, {
      keys: [stateKey(recipientRowId), channelKey(recipientRowId)],
      arguments: ["acked", String(86_400)],
    })
  } catch (error) {
    log("warn", "ack record failed", {
      recipientRowId,
      error: error instanceof Error ? error.message : "unknown",
    })
  }
}

export async function readDeliveryAckState(recipientRowId: string): Promise<AckState | null> {
  const r = await redis()
  try {
    const value = await r.get(stateKey(recipientRowId))
    if (value === "acked" || value === "waiting" || value === "timeout") {
      return value
    }
    return null
  } catch {
    return null
  }
}

export async function waitForSharedDeliveryAck(recipientRowId: string, timeoutMs: number): Promise<boolean> {
  await beginDeliveryAckWait(recipientRowId, timeoutMs)
  if ((await readDeliveryAckState(recipientRowId)) === "acked") {
    return true
  }

  const sub = await redisSubscriber()
  const channel = channelKey(recipientRowId)

  return await new Promise<boolean>((resolve) => {
    let settled = false
    const finish = (acked: boolean) => {
      if (settled) {
        return
      }
      settled = true
      clearTimeout(timer)
      void sub.unsubscribe(channel).catch(() => undefined)
      resolve(acked)
    }

    const timer = setTimeout(() => {
      void (async () => {
        try {
          const r = await redis()
          const result = await r.eval(TIMEOUT_LUA, {
            keys: [stateKey(recipientRowId)],
            arguments: ["acked", "timeout"],
          })
          finish(result === "acked")
        } catch {
          const state = await readDeliveryAckState(recipientRowId)
          finish(state === "acked")
        }
      })()
    }, timeoutMs)

    void sub.subscribe(channel, (message) => {
      if (message === "1") {
        finish(true)
      }
    })
  })
}

export async function resetAckCoordinationForTests(): Promise<void> {
  if (!client) {
    return
  }
  const keys = await client.keys(`${STATE_PREFIX}*`)
  if (keys.length > 0) {
    await client.del(keys)
  }
}

export async function disconnectAckCoordination(): Promise<void> {
  if (subscriber) {
    await subscriber.quit().catch(() => undefined)
    subscriber = null
  }
  if (client) {
    await client.quit().catch(() => undefined)
    client = null
  }
}