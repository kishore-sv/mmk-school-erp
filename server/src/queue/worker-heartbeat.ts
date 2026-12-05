import { RedisClient } from "bun"

import { env } from "../config"

const HEARTBEAT_KEY = "mmk:worker:heartbeat"

export type WorkerHeartbeatPayload = {
  readyAt: string
  lastBeatAt: string
  emailProvider: string
  pushProvider: string
}

let client: RedisClient | null = null

function redis(): RedisClient {
  client ??= new RedisClient(env.REDIS_URL)
  return client
}

export async function getWorkerHeartbeatStatus() {
  try {
    const raw = await redis().get(HEARTBEAT_KEY)
    if (!raw) {
      return {
        status: "stopped" as const,
        available: true,
        readyAt: null,
        lastBeatAt: null,
        emailProvider: null,
        pushProvider: null,
      }
    }
    const heartbeat = JSON.parse(raw) as WorkerHeartbeatPayload
    return {
      status: "ready" as const,
      available: true,
      readyAt: heartbeat.readyAt ?? null,
      lastBeatAt: heartbeat.lastBeatAt ?? null,
      emailProvider: heartbeat.emailProvider ?? null,
      pushProvider: heartbeat.pushProvider ?? null,
    }
  } catch {
    return {
      status: "stopped" as const,
      available: false,
      readyAt: null,
      lastBeatAt: null,
      emailProvider: null,
      pushProvider: null,
    }
  }
}