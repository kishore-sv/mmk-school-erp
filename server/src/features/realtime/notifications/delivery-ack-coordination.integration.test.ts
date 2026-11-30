import { afterAll, beforeAll, expect, test } from "bun:test"
import { randomUUID } from "node:crypto"

import { redisIntegrationAvailable } from "../../../test/redis-integration"
import {
  disconnectAckCoordination,
  readDeliveryAckState,
  recordSharedDeliveryAck,
  resetAckCoordinationForTests,
  waitForSharedDeliveryAck,
} from "./delivery-ack-coordination"

let redisUp = false

beforeAll(async () => {
  process.env.REDIS_URL = process.env.REDIS_URL ?? "redis://127.0.0.1:6379"
  redisUp = await redisIntegrationAvailable(process.env.REDIS_URL)
})

afterAll(async () => {
  await disconnectAckCoordination()
})

test("multi-instance: ack recorded on B resolves waiter on A", async () => {
  if (!redisUp) {
    console.warn("SKIP: Redis unavailable")
    return
  }
  await resetAckCoordinationForTests()
  const recipientRowId = randomUUID()
  const waiter = waitForSharedDeliveryAck(recipientRowId, 5000)
  await Bun.sleep(30)
  await recordSharedDeliveryAck(recipientRowId)
  expect(await waiter).toBe(true)
  expect(await readDeliveryAckState(recipientRowId)).toBe("acked")
})

test("timeout when no acknowledgement arrives", async () => {
  if (!redisUp) {
    console.warn("SKIP: Redis unavailable")
    return
  }
  await resetAckCoordinationForTests()
  const recipientRowId = randomUUID()
  const acked = await waitForSharedDeliveryAck(recipientRowId, 250)
  expect(acked).toBe(false)
  const state = await readDeliveryAckState(recipientRowId)
  expect(state === "timeout" || state === null).toBe(true)
})

test("late ack before timeout handler marks acked atomically", async () => {
  if (!redisUp) {
    console.warn("SKIP: Redis unavailable")
    return
  }
  await resetAckCoordinationForTests()
  const recipientRowId = randomUUID()
  const waiter = waitForSharedDeliveryAck(recipientRowId, 800)
  await Bun.sleep(100)
  await recordSharedDeliveryAck(recipientRowId)
  expect(await waiter).toBe(true)
})