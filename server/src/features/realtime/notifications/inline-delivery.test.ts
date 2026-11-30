import { afterAll, beforeAll, expect, test } from "bun:test"
import { randomUUID } from "node:crypto"

import { resetDbForTests } from "../../../db"
import { ensurePostgresDatabase, resolveTestPostgresUrl } from "../../../db/postgres-test"
import { createNotificationsTransactional } from "./notification-create.service"
import { shouldRunInlineInAppDelivery, shouldRunInlinePushEnqueue } from "./inline-delivery"

beforeAll(async () => {
  process.env.NODE_ENV = "test"
  process.env.POSTGRES_URL = resolveTestPostgresUrl(process.env)
  process.env.NOTIFICATION_OUTBOX_ENABLED = "true"
  process.env.NOTIFICATION_INLINE_DELIVERY = "true"
  await ensurePostgresDatabase(process.env.POSTGRES_URL)
  resetDbForTests()
  const { spawnSync } = await import("node:child_process")
  const migrated = spawnSync("bun", ["src/db/migrate.ts"], {
    cwd: process.cwd(),
    env: process.env,
    encoding: "utf8",
  })
  if (migrated.status !== 0) {
    throw new Error(migrated.stderr || migrated.stdout || "Migration failed.")
  }
})

afterAll(() => {
  resetDbForTests()
})

test("inline in-app disabled when outbox row is active", async () => {
  const created = await createNotificationsTransactional({
    type: "CUSTOM",
    variables: { title: "T", body: "B" },
    recipients: [{ kind: "school_admin", recipientId: randomUUID() }],
  })
  const recipientRowId = created.recipients[0]!.recipientRowId
  expect(await shouldRunInlineInAppDelivery(recipientRowId)).toBe(false)
})

test("inline push disabled when push outbox row is active", async () => {
  const created = await createNotificationsTransactional({
    type: "CUSTOM",
    variables: { title: "T", body: "B" },
    recipients: [{ kind: "school_admin", recipientId: randomUUID() }],
  })
  const recipientRowId = created.recipients[0]!.recipientRowId
  expect(await shouldRunInlinePushEnqueue(recipientRowId)).toBe(false)
})
