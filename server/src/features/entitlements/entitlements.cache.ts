import { RedisClient } from "bun"

import { env } from "../../config"

const TTL_SECONDS = 60 * 60 * 24

let client: RedisClient | null = null

function redis(): RedisClient {
  client ??= new RedisClient(env.REDIS_URL)
  return client
}

export type CachedSchoolFeatures = {
  revision: number
  updatedAt: string
  enabledKeys: string[]
}

function cacheKey(schoolId: string, revision: number) {
  return `mmk:entitlements:school:${schoolId}:rev:${revision}`
}

export async function readCachedSchoolFeatures(
  schoolId: string,
  revision: number,
): Promise<CachedSchoolFeatures | null> {
  try {
    const raw = await redis().get(cacheKey(schoolId, revision))
    if (!raw) {
      return null
    }
    return JSON.parse(raw) as CachedSchoolFeatures
  } catch {
    return null
  }
}

export async function writeCachedSchoolFeatures(
  schoolId: string,
  payload: CachedSchoolFeatures,
): Promise<void> {
  try {
    await redis().set(cacheKey(schoolId, payload.revision), JSON.stringify(payload))
    await redis().expire(cacheKey(schoolId, payload.revision), TTL_SECONDS)
  } catch {
    // Cache is optional; authority remains in Postgres.
  }
}

export async function invalidateSchoolFeaturesCache(schoolId: string): Promise<void> {
  try {
    const pattern = `mmk:entitlements:school:${schoolId}:rev:*`
    const keys = await redis().send("KEYS", [pattern])
    if (Array.isArray(keys) && keys.length > 0) {
      await redis().send("DEL", keys as string[])
    }
  } catch {
    // ignore
  }
}