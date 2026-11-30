import { afterAll, beforeAll, expect, test } from "bun:test"
import { randomUUID } from "node:crypto"
import { and, eq, sql } from "drizzle-orm"

import { getDb, resetDbForTests } from "../../db"
import { ensurePostgresDatabase, resolveTestPostgresUrl } from "../../db/postgres-test"
import {
  announcementRecipients,
  announcements,
  notificationRecipients,
  notifications,
  platformAdminUsers,
  schoolAdminAccounts,
  schools,
} from "../../db/schema"
import { createPlatformDraft, createSchoolDraft } from "./announcement-management.service"
import { inboxUnreadCount, listInbox, markInboxRead } from "./announcement-inbox.service"
import { presignedDownloadForRecipient } from "./announcement-attachments.service"
import { processDueScheduledAnnouncements, publishAnnouncement } from "./announcement-publish.service"
import { scheduleSchoolAnnouncement } from "./announcement-management.service"
import { countAnnouncementRecipients, resolveAnnouncementRecipients } from "./announcement-targeting.service"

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
  process.env.PLATFORM_ADMIN_SEED_EMAIL = process.env.PLATFORM_ADMIN_SEED_EMAIL ?? "mmkerp@gmail.com"
  process.env.PLATFORM_ADMIN_SEED_PASSWORD = process.env.PLATFORM_ADMIN_SEED_PASSWORD ?? "Correct-horse-12"
  spawnSync("bun", ["src/db/seed.ts"], { cwd: process.cwd(), env: process.env, encoding: "utf8" })
})

afterAll(() => {
  resetDbForTests()
})

async function firstSchool() {
  const db = getDb()
  const [school] = await db.select().from(schools).where(eq(schools.status, "active")).limit(1)
  if (!school) {
    throw new Error("No active school in test database.")
  }
  return school
}

test("school announcement draft targets school admins only", async () => {
  const school = await firstSchool()
  const [admin] = await getDb()
    .select()
    .from(schoolAdminAccounts)
    .where(eq(schoolAdminAccounts.schoolId, school.id))
    .limit(1)
  expect(admin).toBeTruthy()

  const draft = await createSchoolDraft(
    school.id,
    school.tenantId,
    admin!.id,
    {
      title: "Sports day",
      body: "Tomorrow is sports day.",
      targeting: { audiences: ["school_admin"] },
    },
    {},
  )
  expect(draft.status).toBe("draft")
  const count = await countAnnouncementRecipients({
    scope: "school",
    schoolId: school.id,
    targeting: { audiences: ["school_admin"] },
  })
  expect(count).toBeGreaterThan(0)
})

test("publish is idempotent and creates notification", async () => {
  const school = await firstSchool()
  const db = getDb()
  const [admin] = await db
    .select()
    .from(schoolAdminAccounts)
    .where(eq(schoolAdminAccounts.schoolId, school.id))
    .limit(1)

  const draft = await createSchoolDraft(
    school.id,
    school.tenantId,
    admin!.id,
    {
      title: "Fee notice",
      body: "Fees due Friday.",
      targeting: { audiences: ["school_admin"] },
    },
    {},
  )

  const first = await publishAnnouncement(
    draft.id,
    { scope: "school", schoolId: school.id, tenantId: school.tenantId, adminId: admin!.id },
    {},
  )
  expect(first.idempotent).toBe(false)

  const second = await publishAnnouncement(
    draft.id,
    { scope: "school", schoolId: school.id, tenantId: school.tenantId, adminId: admin!.id },
    {},
  )
  expect(second.idempotent).toBe(true)

  const [notif] = await db
    .select()
    .from(notifications)
    .where(eq(notifications.sourceEntityId, draft.id))
  expect(notif?.notificationType).toBe("ANNOUNCEMENT_PUBLISHED")

  const recipients = await db
    .select()
    .from(announcementRecipients)
    .where(eq(announcementRecipients.announcementId, draft.id))
  expect(recipients.length).toBeGreaterThan(0)
  const unique = new Set(recipients.map((r) => `${r.recipientKind}:${r.recipientId}`))
  expect(unique.size).toBe(recipients.length)
})

test("cross-school publish rejected", async () => {
  const db = getDb()
  const allSchools = await db.select().from(schools).where(eq(schools.status, "active")).limit(2)
  if (allSchools.length < 2) {
    return
  }
  const [schoolA, schoolB] = allSchools
  const [adminA] = await db
    .select()
    .from(schoolAdminAccounts)
    .where(eq(schoolAdminAccounts.schoolId, schoolA!.id))
    .limit(1)
  const draft = await createSchoolDraft(
    schoolA!.id,
    schoolA!.tenantId,
    adminA!.id,
    { title: "A", body: "A", targeting: { audiences: ["school_admin"] } },
    {},
  )
  await expect(
    publishAnnouncement(
      draft.id,
      { scope: "school", schoolId: schoolB!.id, tenantId: schoolB!.tenantId, adminId: adminA!.id },
      {},
    ),
  ).rejects.toMatchObject({ code: "FORBIDDEN" })
})

test("inbox lists only published announcements for recipient", async () => {
  const school = await firstSchool()
  const db = getDb()
  const [admin] = await db
    .select()
    .from(schoolAdminAccounts)
    .where(eq(schoolAdminAccounts.schoolId, school.id))
    .limit(1)

  const draft = await createSchoolDraft(
    school.id,
    school.tenantId,
    admin!.id,
    { title: "Inbox test", body: "Body", targeting: { audiences: ["school_admin"] } },
    {},
  )
  const before = await listInbox({
    kind: "school_admin",
    recipientId: admin!.id,
    schoolId: school.id,
  })
  const beforeIds = new Set(before.items.map((i) => i.announcementId))

  await publishAnnouncement(
    draft.id,
    { scope: "school", schoolId: school.id, tenantId: school.tenantId, adminId: admin!.id },
    {},
  )

  const after = await listInbox({
    kind: "school_admin",
    recipientId: admin!.id,
    schoolId: school.id,
  })
  expect(after.items.some((i) => i.announcementId === draft.id)).toBe(true)
  expect(beforeIds.has(draft.id)).toBe(false)

  const unread = await inboxUnreadCount("school_admin", admin!.id, school.id)
  expect(unread).toBeGreaterThan(0)

  const inboxRow = after.items.find((i) => i.announcementId === draft.id)!
  await markInboxRead(inboxRow.id, "school_admin", admin!.id, school.id, school.tenantId)
  const unreadAfter = await inboxUnreadCount("school_admin", admin!.id, school.id)
  expect(unreadAfter).toBe(unread - 1)

  const [notifRecipient] = await db
    .select({ readAt: notificationRecipients.readAt })
    .from(notificationRecipients)
    .innerJoin(notifications, eq(notificationRecipients.notificationId, notifications.id))
    .where(
      and(
        eq(notifications.sourceEntityId, draft.id),
        eq(notificationRecipients.recipientId, admin!.id),
        eq(notificationRecipients.recipientKind, "school_admin"),
      ),
    )
    .limit(1)
  expect(notifRecipient?.readAt).not.toBeNull()
})

test("platform announcement resolves active schools", async () => {
  const [platformAdmin] = await getDb().select().from(platformAdminUsers).limit(1)
  expect(platformAdmin).toBeTruthy()
  const draft = await createPlatformDraft(
    platformAdmin!.id,
    {
      title: "Platform update",
      body: "Maintenance tonight.",
      schoolMode: "all_active",
      targeting: { audiences: ["school_admin"] },
    },
    {},
  )
  expect(draft.scope).toBe("platform")
  const { schoolIds } = await resolveAnnouncementRecipients({
    scope: "platform",
    targeting: { schoolMode: "all_active", audiences: ["school_admin"] },
  })
  expect(schoolIds.length).toBeGreaterThan(0)
})

test("portal audiences resolve without client-supplied ids", async () => {
  const school = await firstSchool()
  const db = getDb()
  const [teachers] = await db.execute<{ count: number }>(sql`
    SELECT count(*)::int AS count FROM staff_accounts WHERE school_id = ${school.id}::uuid AND status = 'active'
  `)
  const [parents] = await db.execute<{ count: number }>(sql`
    SELECT count(*)::int AS count FROM parent_accounts WHERE school_id = ${school.id}::uuid AND status = 'active'
  `)
  const [students] = await db.execute<{ count: number }>(sql`
    SELECT count(*)::int AS count FROM student_accounts WHERE school_id = ${school.id}::uuid AND status = 'active'
  `)

  const teacherRecipients = await resolveAnnouncementRecipients({
    scope: "school",
    schoolId: school.id,
    targeting: { audiences: ["portal_teacher"] },
  })
  const parentRecipients = await resolveAnnouncementRecipients({
    scope: "school",
    schoolId: school.id,
    targeting: { audiences: ["portal_parent"] },
  })
  const studentRecipients = await resolveAnnouncementRecipients({
    scope: "school",
    schoolId: school.id,
    targeting: { audiences: ["portal_student"] },
  })

  expect(teacherRecipients.recipients.length).toBe(Number(teachers?.count ?? 0))
  expect(parentRecipients.recipients.length).toBe(Number(parents?.count ?? 0))
  expect(studentRecipients.recipients.length).toBe(Number(students?.count ?? 0))
})

test("concurrent publish does not duplicate recipients or notifications", async () => {
  const school = await firstSchool()
  const db = getDb()
  const [admin] = await db
    .select()
    .from(schoolAdminAccounts)
    .where(eq(schoolAdminAccounts.schoolId, school.id))
    .limit(1)
  const draft = await createSchoolDraft(
    school.id,
    school.tenantId,
    admin!.id,
    { title: "Concurrent", body: "Body", targeting: { audiences: ["school_admin"] } },
    {},
  )
  const actor = {
    scope: "school" as const,
    schoolId: school.id,
    tenantId: school.tenantId,
    adminId: admin!.id,
  }
  const results = await Promise.all([publishAnnouncement(draft.id, actor, {}), publishAnnouncement(draft.id, actor, {})])
  const freshPublishCount = results.filter((r) => !r.idempotent).length
  expect(freshPublishCount).toBe(1)
  const recipients = await db
    .select()
    .from(announcementRecipients)
    .where(eq(announcementRecipients.announcementId, draft.id))
  const unique = new Set(recipients.map((r) => `${r.recipientKind}:${r.recipientId}`))
  expect(unique.size).toBe(recipients.length)
  const notif = await db.select().from(notifications).where(eq(notifications.sourceEntityId, draft.id))
  expect(notif.length).toBe(1)
})

test("scheduler publishes due scheduled announcements once", async () => {
  const school = await firstSchool()
  const db = getDb()
  const [admin] = await db
    .select()
    .from(schoolAdminAccounts)
    .where(eq(schoolAdminAccounts.schoolId, school.id))
    .limit(1)
  const draft = await createSchoolDraft(
    school.id,
    school.tenantId,
    admin!.id,
    { title: "Scheduled", body: "Due", targeting: { audiences: ["school_admin"] } },
    {},
  )
  const dueAt = new Date(Date.now() + 60_000)
  await scheduleSchoolAnnouncement(school.id, draft.id, admin!.id, dueAt, {})
  await db
    .update(announcements)
    .set({ scheduledPublishAt: new Date(Date.now() - 60_000) })
    .where(eq(announcements.id, draft.id))
  const first = await processDueScheduledAnnouncements()
  expect(first).toBeGreaterThanOrEqual(1)
  const second = await processDueScheduledAnnouncements()
  expect(second).toBe(0)
})

test("attachment download rejects unknown attachment", async () => {
  await expect(
    presignedDownloadForRecipient(randomUUID(), "portal_student", randomUUID(), randomUUID()),
  ).rejects.toMatchObject({ code: "NOT_FOUND" })
})

test("archived announcements excluded from inbox", async () => {
  const school = await firstSchool()
  const db = getDb()
  const [admin] = await db
    .select()
    .from(schoolAdminAccounts)
    .where(eq(schoolAdminAccounts.schoolId, school.id))
    .limit(1)
  const draft = await createSchoolDraft(
    school.id,
    school.tenantId,
    admin!.id,
    { title: "Archive me", body: "Body", targeting: { audiences: ["school_admin"] } },
    {},
  )
  await publishAnnouncement(
    draft.id,
    { scope: "school", schoolId: school.id, tenantId: school.tenantId, adminId: admin!.id },
    {},
  )
  await db
    .update(announcements)
    .set({ status: "archived", archivedAt: new Date() })
    .where(eq(announcements.id, draft.id))
  const inbox = await listInbox({
    kind: "school_admin",
    recipientId: admin!.id,
    schoolId: school.id,
  })
  expect(inbox.items.some((i) => i.announcementId === draft.id)).toBe(false)
})