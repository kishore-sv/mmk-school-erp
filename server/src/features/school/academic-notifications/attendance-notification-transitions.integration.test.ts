import { afterAll, beforeAll, expect, test } from "bun:test"
import { randomUUID } from "node:crypto"
import { count, eq } from "drizzle-orm"

import { getDb, resetDbForTests } from "../../../db"
import { ensurePostgresDatabase, resolveTestPostgresUrl } from "../../../db/postgres-test"
import { notificationOutbox, notifications } from "../../../db/schema"
import { attendanceAbsentTransitionIdempotencyKey } from "./attendance-notifications.service"
import { createNotificationsTransactional } from "../../realtime/notifications/notification-create.service"

beforeAll(async () => {
  process.env.NODE_ENV = "test"
  process.env.POSTGRES_URL = resolveTestPostgresUrl(process.env)
  await ensurePostgresDatabase(process.env.POSTGRES_URL)
  resetDbForTests()
  const { spawnSync } = await import("node:child_process")
  const migrated = spawnSync("bun", ["src/db/migrate.ts"], { cwd: process.cwd(), env: process.env, encoding: "utf8" })
  if (migrated.status !== 0) {
    throw new Error(migrated.stderr || migrated.stdout || "Migration failed.")
  }
})

afterAll(() => {
  resetDbForTests()
})

test("present to absent again uses distinct idempotency keys", () => {
  const key1 = attendanceAbsentTransitionIdempotencyKey({
    sessionId: "session",
    scope: "student",
    entityId: "enrollment",
    previousStatus: "present",
    committedAt: new Date("2026-12-02T10:00:00.000Z"),
  })
  const key2 = attendanceAbsentTransitionIdempotencyKey({
    sessionId: "session",
    scope: "student",
    entityId: "enrollment",
    previousStatus: "present",
    committedAt: new Date("2026-12-05T10:00:00.000Z"),
  })
  expect(key1).not.toBe(key2)
})

test("duplicate notification create with same transition idempotency key is idempotent", async () => {
  const db = getDb()
  const recipientId = randomUUID()
  const idempotencyKey = attendanceAbsentTransitionIdempotencyKey({
    sessionId: randomUUID(),
    scope: "student",
    entityId: randomUUID(),
    previousStatus: "present",
    committedAt: new Date("2026-12-02T10:00:00.000Z"),
  })

  const first = await createNotificationsTransactional({
    type: "STUDENT_MARKED_ABSENT",
    variables: {
      description: "Test",
      attendanceDate: "02/12/2026",
      studentId: randomUUID(),
    },
    recipients: [{ kind: "school_admin", recipientId }],
    idempotencyKey,
  })
  const second = await createNotificationsTransactional({
    type: "STUDENT_MARKED_ABSENT",
    variables: {
      description: "Test",
      attendanceDate: "02/12/2026",
      studentId: randomUUID(),
    },
    recipients: [{ kind: "school_admin", recipientId }],
    idempotencyKey,
  })

  expect(second.idempotent).toBe(true)
  expect(second.notificationId).toBe(first.notificationId)
  const rows = await db.select({ c: count() }).from(notifications).where(eq(notifications.idempotencyKey, idempotencyKey))
  expect(Number(rows[0]?.c ?? 0)).toBe(1)
})

test("failed transaction rollbacks do not leave notification rows", async () => {
  const db = getDb()
  const recipientId = randomUUID()
  const idempotencyKey = `rollback:${randomUUID()}`

  await expect(
    db.transaction(async (tx) => {
      await createNotificationsTransactional(
        {
          type: "CUSTOM",
          variables: { title: "Rollback", body: "Should not persist" },
          recipients: [{ kind: "school_admin", recipientId }],
          idempotencyKey,
        },
        tx,
      )
      throw new Error("force rollback")
    }),
  ).rejects.toThrow("force rollback")

  const persisted = await db
    .select({ c: count() })
    .from(notifications)
    .where(eq(notifications.idempotencyKey, idempotencyKey))
  expect(Number(persisted[0]?.c ?? 0)).toBe(0)
  expect((await db.select({ c: count() }).from(notificationOutbox))[0]?.c).toBeDefined()
})