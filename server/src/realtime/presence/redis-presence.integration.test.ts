import { afterAll, beforeAll, expect, test } from "bun:test"
import { randomUUID } from "node:crypto"

import { redisIntegrationAvailable } from "../../test/redis-integration"
import {
  listPresentDeviceIds,
  registerDevicePresence,
  removeDeviceSocketPresence,
} from "./redis-presence"

let redisUp = false

beforeAll(async () => {
  process.env.REDIS_URL = process.env.REDIS_URL ?? "redis://127.0.0.1:6379"
  redisUp = await redisIntegrationAvailable(process.env.REDIS_URL)
})

afterAll(() => undefined)

test("multiple devices remain present independently", async () => {
  if (!redisUp) {
    console.warn("SKIP: Redis unavailable")
    return
  }
  const userId = randomUUID()
  const deviceA = `device-a-${randomUUID().slice(0, 8)}`
  const deviceB = `device-b-${randomUUID().slice(0, 8)}`
  await registerDevicePresence({
    kind: "portal_parent",
    recipientUserId: userId,
    deviceId: deviceA,
    socketId: randomUUID(),
    app: "mobile",
    schoolId: null,
    tenantId: null,
  })
  await registerDevicePresence({
    kind: "portal_parent",
    recipientUserId: userId,
    deviceId: deviceB,
    socketId: randomUUID(),
    app: "mobile",
    schoolId: null,
    tenantId: null,
  })
  const present = await listPresentDeviceIds("portal_parent", userId)
  expect(present.sort()).toEqual([deviceA, deviceB].sort())
})

test("disconnecting one socket keeps same device online", async () => {
  if (!redisUp) {
    console.warn("SKIP: Redis unavailable")
    return
  }
  const userId = randomUUID()
  const deviceId = `device-${randomUUID().slice(0, 8)}`
  const socketOne = randomUUID()
  const socketTwo = randomUUID()
  await registerDevicePresence({
    kind: "portal_parent",
    recipientUserId: userId,
    deviceId,
    socketId: socketOne,
    app: "mobile",
    schoolId: null,
    tenantId: null,
  })
  await registerDevicePresence({
    kind: "portal_parent",
    recipientUserId: userId,
    deviceId,
    socketId: socketTwo,
    app: "mobile",
    schoolId: null,
    tenantId: null,
  })
  await removeDeviceSocketPresence("portal_parent", userId, deviceId, socketOne)
  const present = await listPresentDeviceIds("portal_parent", userId)
  expect(present).toContain(deviceId)
})