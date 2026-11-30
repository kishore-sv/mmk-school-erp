import { createClient, type RedisClientType } from "redis"

import { env } from "../../config"
import type { RecipientKind } from "../../features/realtime/recipient"
import type { RealtimeClientApp } from "../protocol"
import {
  presenceDeviceIndexKey,
  presenceDeviceKey,
  presenceDeviceSocketsKey,
} from "./presence-keys"
import { recipientKindForSocket } from "./recipient-kind"

export type PresenceRecord = {
  socketId: string
  app: RealtimeClientApp
  schoolId: string | null
  tenantId: string | null
  deviceId: string
  lastSeen: string
}

let client: RedisClientType | null = null

async function redis(): Promise<RedisClientType> {
  if (!client) {
    client = createClient({ url: env.REDIS_URL })
    client.on("error", () => undefined)
    await client.connect()
  }
  return client
}

function presenceTtlSeconds(): number {
  return env.NOTIFICATION_PRESENCE_TTL_SECONDS
}

async function refreshPresenceKeys(
  r: RedisClientType,
  kind: RecipientKind,
  recipientUserId: string,
  deviceId: string,
): Promise<void> {
  const ttl = presenceTtlSeconds()
  const deviceKey = presenceDeviceKey(kind, recipientUserId, deviceId)
  const socketsKey = presenceDeviceSocketsKey(kind, recipientUserId, deviceId)
  const indexKey = presenceDeviceIndexKey(kind, recipientUserId)
  await r.expire(deviceKey, ttl)
  await r.expire(socketsKey, ttl)
  await r.expire(indexKey, ttl)
}

export async function registerDevicePresence(input: {
  kind: RecipientKind
  recipientUserId: string
  deviceId: string
  socketId: string
  app: RealtimeClientApp
  schoolId: string | null
  tenantId: string | null
}): Promise<void> {
  const r = await redis()
  const socketsKey = presenceDeviceSocketsKey(input.kind, input.recipientUserId, input.deviceId)
  const indexKey = presenceDeviceIndexKey(input.kind, input.recipientUserId)
  const key = presenceDeviceKey(input.kind, input.recipientUserId, input.deviceId)
  const record: PresenceRecord = {
    socketId: input.socketId,
    app: input.app,
    schoolId: input.schoolId,
    tenantId: input.tenantId,
    deviceId: input.deviceId,
    lastSeen: new Date().toISOString(),
  }
  await r.sAdd(socketsKey, input.socketId)
  await r.sAdd(indexKey, input.deviceId)
  await r.set(key, JSON.stringify(record), { EX: presenceTtlSeconds() })
  await refreshPresenceKeys(r, input.kind, input.recipientUserId, input.deviceId)
}

export async function touchDevicePresence(
  kind: RecipientKind,
  recipientUserId: string,
  deviceId: string,
  socketId: string,
): Promise<void> {
  const r = await redis()
  const socketsKey = presenceDeviceSocketsKey(kind, recipientUserId, deviceId)
  const isMember = await r.sIsMember(socketsKey, socketId)
  if (!isMember) {
    return
  }
  const key = presenceDeviceKey(kind, recipientUserId, deviceId)
  const raw = await r.get(key)
  if (!raw) {
    return
  }
  const record = JSON.parse(raw) as PresenceRecord
  record.lastSeen = new Date().toISOString()
  await r.set(key, JSON.stringify(record), { EX: presenceTtlSeconds() })
  await refreshPresenceKeys(r, kind, recipientUserId, deviceId)
}

export async function removeDeviceSocketPresence(
  kind: RecipientKind,
  recipientUserId: string,
  deviceId: string,
  socketId: string,
): Promise<void> {
  const r = await redis()
  const socketsKey = presenceDeviceSocketsKey(kind, recipientUserId, deviceId)
  const indexKey = presenceDeviceIndexKey(kind, recipientUserId)
  const deviceKey = presenceDeviceKey(kind, recipientUserId, deviceId)
  await r.sRem(socketsKey, socketId)
  const remaining = await r.sCard(socketsKey)
  if (remaining > 0) {
    await refreshPresenceKeys(r, kind, recipientUserId, deviceId)
    return
  }
  await r.del(socketsKey)
  await r.del(deviceKey)
  await r.sRem(indexKey, deviceId)
}

/** @deprecated use removeDeviceSocketPresence */
export async function removeDevicePresence(
  kind: RecipientKind,
  recipientUserId: string,
  deviceId: string,
): Promise<void> {
  const r = await redis()
  const socketsKey = presenceDeviceSocketsKey(kind, recipientUserId, deviceId)
  const indexKey = presenceDeviceIndexKey(kind, recipientUserId)
  const deviceKey = presenceDeviceKey(kind, recipientUserId, deviceId)
  await r.del(socketsKey)
  await r.del(deviceKey)
  await r.sRem(indexKey, deviceId)
}

export async function listPresentDeviceIds(
  kind: RecipientKind,
  recipientUserId: string,
): Promise<string[]> {
  const r = await redis()
  const indexKey = presenceDeviceIndexKey(kind, recipientUserId)
  const deviceIds = await r.sMembers(indexKey)
  if (deviceIds.length === 0) {
    return []
  }
  const present: string[] = []
  for (const deviceId of deviceIds) {
    const socketsKey = presenceDeviceSocketsKey(kind, recipientUserId, deviceId)
    const count = await r.sCard(socketsKey)
    if (count > 0) {
      present.push(deviceId)
      continue
    }
    await r.sRem(indexKey, deviceId)
    await r.del(presenceDeviceKey(kind, recipientUserId, deviceId))
  }
  return present
}

export async function isDevicePresent(
  kind: RecipientKind,
  recipientUserId: string,
  deviceId: string,
): Promise<boolean> {
  const r = await redis()
  const count = await r.sCard(presenceDeviceSocketsKey(kind, recipientUserId, deviceId))
  return count > 0
}

export { recipientKindForSocket }