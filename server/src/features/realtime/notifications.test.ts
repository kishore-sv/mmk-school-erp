import { afterAll, beforeAll, expect, test } from "bun:test"
import { randomUUID } from "node:crypto"

import { getDb, resetDbForTests } from "../../db"
import { ensurePostgresDatabase, resolveTestPostgresUrl } from "../../db/postgres-test"
import {
  notificationDeliveries,
  notificationOutbox,
  notificationRecipients,
  notifications,
  pushDeliveryJobs,
  schools,
} from "../../db/schema"
import { ApiError } from "../platform/errors"
import {
  getNotificationDefinition,
  renderNotificationContent,
} from "./notifications/notification-registry"
import { assertTemplateVariables } from "./notifications/notification-templates"
import { resolveNotificationActionKey, resolveNotificationDestination } from "./notifications/notification-routes"
import * as notificationService from "./notifications.service"
import { createNotificationsTransactional } from "./notifications/notification-create.service"
import { toNotificationDto } from "./notifications/notification-dto"
import { DETAILED_PUSH_SOURCE_MODULES } from "./notifications/push-surface-allowlist"
import { pushContentForNotificationType, resolvePushSurfacePolicyFromMetadata } from "./notifications/push-privacy"
import { enqueuePushForNotification } from "./push-dispatch"
import { and, count, eq, sql } from "drizzle-orm"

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

test("registry contains example notification types", () => {
  const absent = getNotificationDefinition("STUDENT_MARKED_ABSENT")
  expect(absent.category).toBe("attendance")
  expect(absent.priority).toBe("high")
  expect(getNotificationDefinition("TIMETABLE_PERIOD_CANCELLED").category).toBe("academics")
  const fee = getNotificationDefinition("FEE_REMINDER")
  expect(fee.icon).toBe("wallet")
  expect(getNotificationDefinition("ANNOUNCEMENT_PUBLISHED").channels.push).toBe(true)
})

test("registry rejects unknown notification types", () => {
  expect(() => getNotificationDefinition("NOT_A_TYPE")).toThrow(ApiError)
})

test("template rendering substitutes variables", () => {
  const rendered = renderNotificationContent("STUDENT_MARKED_ABSENT", {
    description: "Ananya was marked absent on 02/12/2026.",
    attendanceDate: "02/12/2026",
    studentId: randomUUID(),
  })
  expect(rendered.title).toBe("Student Marked Absent")
  expect(rendered.body).toContain("Ananya")
  expect(rendered.actionKey).toBe("attendance.student")
})

test("template validation requires variables", () => {
  expect(() => assertTemplateVariables(["studentName"], {})).toThrow(ApiError)
})

test("route registry rejects URL action keys", () => {
  expect(resolveNotificationActionKey("https://evil.example")).toBeNull()
  expect(resolveNotificationActionKey("announcements.detail")?.routeKey).toBe("announcements.detail")
})

test("examination portal destinations include tab and role-specific exams path", () => {
  const examinationId = randomUUID()
  expect(
    resolveNotificationDestination({
      actionKey: "examination.portal.timetable",
      recipientKind: "portal_parent",
      actionParams: { examinationId },
    }),
  ).toBe(`/parent/exams?examinationId=${examinationId}&tab=timetable`)
  expect(
    resolveNotificationDestination({
      actionKey: "examination.portal.hall_ticket",
      recipientKind: "portal_student",
      actionParams: { examinationId },
    }),
  ).toBe(`/student/exams?examinationId=${examinationId}&tab=hall-ticket`)
})

test("announcement destinations are role-aware on portal", () => {
  const id = randomUUID()
  expect(
    resolveNotificationDestination({
      actionKey: "announcements.detail",
      recipientKind: "portal_teacher",
      actionParams: { announcementId: id },
    }),
  ).toBe(`/teacher/announcements?announcementId=${id}`)
  expect(
    resolveNotificationDestination({
      actionKey: "announcements.detail",
      recipientKind: "portal_student",
      actionParams: { announcementId: id },
    }),
  ).toBe(`/student/announcements?announcementId=${id}`)
  expect(
    resolveNotificationDestination({
      actionKey: "announcements.detail",
      recipientKind: "portal_parent",
      actionParams: { announcementId: id },
    }),
  ).toBe(`/parent/announcements?announcementId=${id}`)
  expect(
    resolveNotificationDestination({
      actionKey: "announcements.detail",
      recipientKind: "school_admin",
      actionParams: { announcementId: id },
    }),
  ).toBe(`/notifications-communication/platform-announcements?announcementId=${id}`)
})

test("creates notification with recipients, outbox and delivery rows", async () => {
  const recipientId = randomUUID()
  const idempotencyKey = `test:${randomUUID()}`
  const result = await createNotificationsTransactional({
    type: "FEE_REMINDER",
    variables: { studentName: "Ravi", studentId: randomUUID() },
    recipients: [{ kind: "portal_parent", recipientId }],
    schoolId: null,
    idempotencyKey,
    actionParams: { studentId: randomUUID() },
  })
  expect(result.idempotent).toBe(false)
  expect(result.recipients).toHaveLength(1)

  const db = getDb()
  const outboxRows = await db.select().from(notificationOutbox)
  expect(outboxRows.some((row) => row.notificationRecipientId === result.recipients[0]!.recipientRowId)).toBe(
    true,
  )
  const deliveries = await db
    .select()
    .from(notificationDeliveries)
    .where(eq(notificationDeliveries.notificationRecipientId, result.recipients[0]!.recipientRowId))
  expect(deliveries.length).toBeGreaterThanOrEqual(2)
})

test("idempotent persistAndDeliver skips second inline emit when already sent", async () => {
  const recipientId = randomUUID()
  const idempotencyKey = `persist:${randomUUID()}`
  const first = await notificationService.persistAndDeliverNotification({
    kind: "school_admin",
    recipientId,
    title: "Once",
    body: "Only once",
    idempotencyKey,
  })
  const db = getDb()
  await db
    .update(notificationDeliveries)
    .set({ status: "sent", deliveredAt: new Date() })
    .where(
      and(
        eq(notificationDeliveries.notificationRecipientId, first.id),
        eq(notificationDeliveries.channel, "in_app"),
      ),
    )
  const second = await notificationService.persistAndDeliverNotification({
    kind: "school_admin",
    recipientId,
    title: "Once",
    body: "Only once",
    idempotencyKey,
  })
  expect(second.id).toBe(first.id)
})

test("idempotent notification create returns existing recipients", async () => {
  const recipientId = randomUUID()
  const idempotencyKey = `idem:${randomUUID()}`
  const first = await createNotificationsTransactional({
    type: "CUSTOM",
    variables: { title: "Hello", body: "World" },
    recipients: [{ kind: "school_admin", recipientId }],
    idempotencyKey,
  })
  const second = await createNotificationsTransactional({
    type: "CUSTOM",
    variables: { title: "Hello", body: "World" },
    recipients: [{ kind: "school_admin", recipientId }],
    idempotencyKey,
  })
  expect(second.idempotent).toBe(true)
  expect(second.notificationId).toBe(first.notificationId)
  const db = getDb()
  const total = await db.select({ c: count() }).from(notifications).where(eq(notifications.idempotencyKey, idempotencyKey))
  expect(total[0]?.c).toBe(1)
})

test("persistAndDeliver leaves outbox pending and records inline delivery", async () => {
  const recipientId = randomUUID()
  const dto = await notificationService.persistAndDeliverNotification({
    kind: "school_admin",
    recipientId,
    title: "Outbox",
    body: "Pending",
  })
  const db = getDb()
  const outbox = await db
    .select()
    .from(notificationOutbox)
    .where(eq(notificationOutbox.notificationRecipientId, dto.id))
  expect(outbox.length).toBeGreaterThan(0)
  expect(outbox.every((row) => row.status === "pending")).toBe(true)
  const deliveries = await db
    .select()
    .from(notificationDeliveries)
    .where(eq(notificationDeliveries.notificationRecipientId, dto.id))
  const inApp = deliveries.find((row) => row.channel === "in_app")
  expect(inApp).toBeTruthy()
  expect(inApp!.status === "sent" || inApp!.status === "queued").toBe(true)
})

test("push jobs store notification_recipient_id inbox id", async () => {
  const recipientId = randomUUID()
  const token = `test-token-${randomUUID()}`
  const db = getDb()
  await db.execute(sql`
    INSERT INTO user_device_push_tokens (school_id, recipient_kind, recipient_id, platform, token)
    VALUES (NULL, 'school_admin', ${recipientId}::uuid, 'android', ${token})
  `)
  const created = await createNotificationsTransactional({
    type: "CUSTOM",
    variables: { title: "Push", body: "Job" },
    recipients: [{ kind: "school_admin", recipientId }],
  })
  const recipientRowId = created.recipients[0]!.recipientRowId
  const [ctx] = await db
    .select({
      notification: notifications,
      recipient: notificationRecipients,
    })
    .from(notificationRecipients)
    .innerJoin(notifications, eq(notificationRecipients.notificationId, notifications.id))
    .where(eq(notificationRecipients.id, recipientRowId))
  const dto = toNotificationDto(ctx!.notification, ctx!.recipient)
  await enqueuePushForNotification(recipientRowId, "school_admin", recipientId, null, dto)
  const jobs = await db
    .select()
    .from(pushDeliveryJobs)
    .where(eq(pushDeliveryJobs.notificationRecipientId, recipientRowId))
  expect(jobs.length).toBeGreaterThan(0)
})

test("persistAndDeliver maintains API DTO compatibility fields", async () => {
  const recipientId = randomUUID()
  const dto = await notificationService.persistAndDeliverNotification({
    kind: "platform_admin",
    recipientId,
    title: "Test title",
    body: "Test body",
    metadata: { source: "test" },
  })
  expect(dto.id).toBeTruthy()
  expect(dto.title).toBe("Test title")
  expect(dto.body).toBe("Test body")
  expect(dto.metadata.source).toBe("test")
  expect(dto.type).toBe("CUSTOM")
  expect(dto.iconKey).toBe("bell")
})

test("list, unread count, pagination and read filters", async () => {
  const recipientId = randomUUID()
  for (let i = 0; i < 3; i++) {
    await notificationService.persistAndDeliverNotification({
      kind: "school_admin",
      recipientId,
      schoolId: null,
      title: `N${i}`,
      body: `Body ${i}`,
    })
  }
  const page1 = await notificationService.listNotifications({
    kind: "school_admin",
    recipientId,
    limit: 2,
  })
  expect(page1.items).toHaveLength(2)
  expect(page1.nextCursor).toBeTruthy()
  const page2 = await notificationService.listNotifications({
    kind: "school_admin",
    recipientId,
    limit: 2,
    cursor: page1.nextCursor,
  })
  expect(page2.items.length).toBeGreaterThanOrEqual(1)

  const unread = await notificationService.unreadCount({ kind: "school_admin", recipientId })
  expect(unread).toBe(3)

  const unreadOnly = await notificationService.listNotifications({
    kind: "school_admin",
    recipientId,
    read: "unread",
  })
  expect(unreadOnly.items.every((item) => !item.readAt)).toBe(true)

  const firstId = page1.items[0]!.id
  const marked = await notificationService.markRead({
    kind: "school_admin",
    recipientId,
    notificationId: firstId,
  })
  expect(marked?.readAt).toBeTruthy()

  const unreadAfter = await notificationService.unreadCount({ kind: "school_admin", recipientId })
  expect(unreadAfter).toBe(2)

  await notificationService.markAllRead({ kind: "school_admin", recipientId })
  expect(await notificationService.unreadCount({ kind: "school_admin", recipientId })).toBe(0)
})

test("tenant isolation via school filter on list and unread count", async () => {
  const db = getDb()
  const [school] = await db.select({ id: schools.id, tenantId: schools.tenantId }).from(schools).limit(1)
  if (!school) {
    return
  }
  const otherSchool = await db
    .select({ id: schools.id })
    .from(schools)
    .where(sql`${schools.id} <> ${school.id}`)
    .limit(1)
  const recipientId = randomUUID()
  await notificationService.persistAndDeliverNotification({
    kind: "portal_teacher",
    recipientId,
    schoolId: school.id,
    tenantId: school.tenantId,
    title: "Scoped",
    body: "Only this school",
  })
  const visible = await notificationService.listNotifications({
    kind: "portal_teacher",
    recipientId,
    schoolId: school.id,
  })
  expect(visible.items).toHaveLength(1)
  if (otherSchool[0]) {
    const hidden = await notificationService.listNotifications({
      kind: "portal_teacher",
      recipientId,
      schoolId: otherSchool[0].id,
    })
    expect(hidden.items).toHaveLength(0)
  }
})

test("legacy in_app rows were migrated into normalized tables", async () => {
  const db = getDb()
  const [legacyCount] = await db.execute<{ count: string }>(sql`
    SELECT count(*)::text AS count FROM in_app_notifications
  `)
  const [normalizedCount] = await db.execute<{ count: string }>(sql`
    SELECT count(*)::text AS count FROM notification_recipients
    WHERE notification_id IN (SELECT id FROM notifications WHERE source_module = 'legacy_migration')
  `)
  const legacy = Number(legacyCount?.count ?? 0)
  const normalized = Number(normalizedCount?.count ?? 0)
  expect(normalized).toBe(legacy)
})

test("recipient ownership enforced on mark read", async () => {
  const owner = randomUUID()
  const other = randomUUID()
  const dto = await notificationService.persistAndDeliverNotification({
    kind: "school_admin",
    recipientId: owner,
    title: "Private",
    body: "Body",
  })
  const denied = await notificationService.markRead({
    kind: "school_admin",
    recipientId: other,
    notificationId: dto.id,
  })
  expect(denied).toBeNull()
})

test("custom create strips untrusted pushSurfacePolicy metadata", async () => {
  const recipientId = randomUUID()
  const created = await createNotificationsTransactional({
    type: "CUSTOM",
    variables: { title: "Private", body: "Fee ₹900 due" },
    recipients: [{ kind: "school_admin", recipientId }],
    metadata: { pushSurfacePolicy: "approved_non_sensitive", source: "client" },
  })
  const db = getDb()
  const [row] = await db
    .select()
    .from(notifications)
    .where(eq(notifications.id, created.notificationId))
  expect(row?.metadata).toMatchObject({ pushSurfacePolicy: "generic", source: "client" })
})

test("unauthorized detailedPushSourceModule stays generic", async () => {
  const recipientId = randomUUID()
  const created = await createNotificationsTransactional({
    type: "CUSTOM",
    variables: { title: "Private", body: "Sensitive" },
    recipients: [{ kind: "school_admin", recipientId }],
    metadata: { pushSurfacePolicy: "approved_non_sensitive" },
    detailedPushSourceModule: "evil:module",
  })
  const db = getDb()
  const [row] = await db
    .select()
    .from(notifications)
    .where(eq(notifications.id, created.notificationId))
  expect(row?.metadata).toMatchObject({ pushSurfacePolicy: "generic" })
})

test("allowlisted detailedPushSourceModule enables approved custom push", async () => {
  const allowed = [...DETAILED_PUSH_SOURCE_MODULES][0]!
  const recipientId = randomUUID()
  const created = await createNotificationsTransactional({
    type: "CUSTOM",
    variables: { title: "Maintenance", body: "Scheduled downtime tonight." },
    recipients: [{ kind: "school_admin", recipientId }],
    detailedPushSourceModule: allowed,
  })
  const db = getDb()
  const [row] = await db
    .select()
    .from(notifications)
    .where(eq(notifications.id, created.notificationId))
  expect(row?.metadata).toMatchObject({ pushSurfacePolicy: "approved_non_sensitive" })
  const definition = getNotificationDefinition("CUSTOM")
  const policy = resolvePushSurfacePolicyFromMetadata(row?.metadata as Record<string, unknown>)
  const push = pushContentForNotificationType(definition, row!.title, row!.body, { pushSurfacePolicy: policy })
  expect(push.body).toContain("downtime")
})

test("transaction rollback leaves no orphan notification on forced failure", async () => {
  const db = getDb()
  const before = await db.select({ c: count() }).from(notifications)
  const beforeCount = before[0]?.c ?? 0
  try {
    await db.transaction(async (tx) => {
      const [notification] = await tx
        .insert(notifications)
        .values({
          notificationType: "CUSTOM",
          category: "system",
          title: "Rollback",
          body: "Test",
        })
        .returning()
      await tx.insert(notificationRecipients).values({
        notificationId: notification!.id,
        recipientKind: "school_admin",
        recipientId: randomUUID(),
      })
      throw new Error("forced rollback")
    })
  } catch {
    /* expected */
  }
  const after = await db.select({ c: count() }).from(notifications)
  expect(after[0]?.c).toBe(beforeCount)
})