import { afterAll, beforeAll, expect, test } from "bun:test"
import { randomUUID } from "node:crypto"
import { and, eq } from "drizzle-orm"

import { getDb, resetDbForTests } from "../../../db"
import { ensurePostgresDatabase, resolveTestPostgresUrl } from "../../../db/postgres-test"
import { notificationDeliveries, notificationRecipients } from "../../../db/schema"
import { createNotificationsTransactional } from "./notification-create.service"
import { acknowledgeNotificationDelivered } from "./delivery-acknowledgement"
import type { SocketPrincipal } from "../../../realtime/socket-types"

beforeAll(async () => {
  process.env.NODE_ENV = "test"
  process.env.POSTGRES_URL = resolveTestPostgresUrl(process.env)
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

function principal(userId: string): SocketPrincipal {
  return {
    app: "school_admin",
    userId,
    sessionId: randomUUID(),
    schoolId: null,
    tenantId: null,
    deviceId: "test-device",
  }
}

test("acknowledgement rejects cross-user notification id", async () => {
  const owner = randomUUID()
  const attacker = randomUUID()
  const created = await createNotificationsTransactional({
    type: "CUSTOM",
    variables: { title: "T", body: "B" },
    recipients: [{ kind: "school_admin", recipientId: owner }],
  })
  const recipientRowId = created.recipients[0]!.recipientRowId
  const ok = await acknowledgeNotificationDelivered(principal(attacker), recipientRowId)
  expect(ok).toBe(false)
})

test("acknowledgement is idempotent for owner", async () => {
  const owner = randomUUID()
  const created = await createNotificationsTransactional({
    type: "CUSTOM",
    variables: { title: "T", body: "B" },
    recipients: [{ kind: "school_admin", recipientId: owner }],
  })
  const recipientRowId = created.recipients[0]!.recipientRowId
  const auth = principal(owner)
  expect(await acknowledgeNotificationDelivered(auth, recipientRowId)).toBe(true)
  expect(await acknowledgeNotificationDelivered(auth, recipientRowId)).toBe(true)

  const [row] = await getDb()
    .select()
    .from(notificationDeliveries)
    .where(
      and(
        eq(notificationDeliveries.notificationRecipientId, recipientRowId),
        eq(notificationDeliveries.channel, "in_app"),
      ),
    )
  expect(row?.status).toBe("acknowledged")

  const [recipient] = await getDb()
    .select()
    .from(notificationRecipients)
    .where(eq(notificationRecipients.id, recipientRowId))
  expect(recipient?.readAt).toBeNull()
})