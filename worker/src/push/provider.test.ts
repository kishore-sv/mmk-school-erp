import { expect, test } from "bun:test"

import { createPushProvider } from "./provider"

const sampleJob = {
  id: "job-1",
  pushJobId: "00000000-0000-4000-8000-000000000001",
  pushTokenId: "00000000-0000-4000-8000-000000000002",
  token: "fake-token",
  platform: "android" as const,
  title: "Title",
  body: "Body",
  idempotencyKey: "idem",
  attempt: 0,
  maxAttempts: 3,
  priority: "normal" as const,
  data: { notificationId: "00000000-0000-4000-8000-000000000003" },
}

test("console push provider succeeds", async () => {
  const provider = createPushProvider("console")
  const result = await provider.send(sampleJob)
  expect(result.ok).toBe(true)
  expect(result.providerMessageId).toBe("console")
})

test("fcm push provider without credentials returns permanent failure", async () => {
  const prev = { ...process.env }
  delete process.env.FCM_PROJECT_ID
  delete process.env.FCM_CLIENT_EMAIL
  delete process.env.FCM_PRIVATE_KEY
  const provider = createPushProvider("fcm")
  const result = await provider.send(sampleJob)
  expect(result.ok).toBe(false)
  expect(result.permanentError).toBe(true)
  process.env = prev
})