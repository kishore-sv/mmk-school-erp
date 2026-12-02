import { afterAll, beforeAll, expect, test } from "bun:test"
import { randomUUID } from "node:crypto"
import { and, eq } from "drizzle-orm"

import { getDb, resetDbForTests } from "../../../db"
import { ensurePostgresDatabase, resolveTestPostgresUrl } from "../../../db/postgres-test"
import { notificationDeliveries, notificationOutbox } from "../../../db/schema"
import { createNotificationsTransactional } from "./notification-create.service"
import { claimNextOutboxRow, claimOutboxForRecipient, completeOutboxRow } from "./outbox-claim"
import { NotificationOutboxEventTypes } from "./notification-outbox-contract"
import { env } from "../../../config"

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

test("outbox claim sets processing and skip locked avoids same row", async () => {
  const recipientId = randomUUID()
  const created = await createNotificationsTransactional({
    type: "CUSTOM",
    variables: { title: "Claim", body: "Test" },
    recipients: [{ kind: "school_admin", recipientId }],
  })
  const targetRecipientId = created.recipients[0]!.recipientRowId
  let claimed = null as Awaited<ReturnType<typeof claimNextOutboxRow>>
  for (let i = 0; i < 100; i++) {
    const row = await claimNextOutboxRow(NotificationOutboxEventTypes.inAppDeliver)
    if (!row) {
      break
    }
    if (row.notificationRecipientId === targetRecipientId) {
      claimed = row
      break
    }
    await completeOutboxRow(row.id)
  }
  expect(claimed?.status).toBe("processing")
  const duplicate = await claimNextOutboxRow(NotificationOutboxEventTypes.inAppDeliver)
  expect(duplicate?.id).not.toBe(claimed?.id)
  if (claimed) {
    await completeOutboxRow(claimed.id)
  }
  if (duplicate) {
    await completeOutboxRow(duplicate.id)
  }
})

test("outbox stays pending when inline delivery disabled path creates rows only", async () => {
  const recipientId = randomUUID()
  const created = await createNotificationsTransactional({
    type: "FEE_REMINDER",
    variables: { studentName: "A", studentId: randomUUID() },
    recipients: [{ kind: "portal_parent", recipientId }],
  })
  const recipientRowId = created.recipients[0]!.recipientRowId
  const outbox = await getDb()
    .select()
    .from(notificationOutbox)
    .where(eq(notificationOutbox.notificationRecipientId, recipientRowId))
  expect(outbox.every((entry) => entry.status === "pending")).toBe(true)
  const deliveries = await getDb()
    .select()
    .from(notificationDeliveries)
    .where(
      and(
        eq(notificationDeliveries.notificationRecipientId, recipientRowId),
        eq(notificationDeliveries.channel, "in_app"),
      ),
    )
  expect(deliveries[0]?.status).toBe("queued")
})

test("priority ordering claims high before low", async () => {
  const recipientA = randomUUID()
  const recipientB = randomUUID()
  const db = getDb()
  const low = await createNotificationsTransactional({
    type: "CUSTOM",
    variables: { title: "Low", body: "L" },
    recipients: [{ kind: "school_admin", recipientId: recipientA }],
  })
  const high = await createNotificationsTransactional({
    type: "STUDENT_MARKED_ABSENT",
    variables: {
      description: "Student was marked absent.",
      attendanceDate: "02/12/2026",
      studentId: randomUUID(),
    },
    recipients: [{ kind: "school_admin", recipientId: recipientB }],
  })
  const lowOutbox = await db
    .select()
    .from(notificationOutbox)
    .where(eq(notificationOutbox.notificationRecipientId, low.recipients[0]!.recipientRowId))
    .limit(1)
  const highOutbox = await db
    .select()
    .from(notificationOutbox)
    .where(eq(notificationOutbox.notificationRecipientId, high.recipients[0]!.recipientRowId))
    .limit(1)
  expect(lowOutbox[0]?.priority).toBe("normal")
  expect(highOutbox[0]?.priority).toBe("high")
  const claimed = await claimNextOutboxRow(NotificationOutboxEventTypes.inAppDeliver)
  expect(claimed?.priority).toBe("high")
  if (claimed) {
    await completeOutboxRow(claimed.id)
  }
})

test("env documents inline delivery toggle", () => {
  expect(typeof env.NOTIFICATION_INLINE_DELIVERY).toBe("boolean")
  expect(typeof env.NOTIFICATION_OUTBOX_ENABLED).toBe("boolean")
})

test("claimOutboxForRecipient claims the in-app row for a recipient", async () => {
  const recipientId = randomUUID()
  const created = await createNotificationsTransactional({
    type: "CUSTOM",
    variables: { title: "Per recipient", body: "X" },
    recipients: [{ kind: "school_admin", recipientId }],
  })
  const recipientRowId = created.recipients[0]!.recipientRowId
  const claimed = await claimOutboxForRecipient(recipientRowId, NotificationOutboxEventTypes.inAppDeliver)
  expect(claimed?.notificationRecipientId).toBe(recipientRowId)
  expect(claimed?.status).toBe("processing")
  if (claimed) {
    await completeOutboxRow(claimed.id)
  }
})