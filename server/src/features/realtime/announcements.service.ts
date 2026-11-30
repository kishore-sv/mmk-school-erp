import { and, desc, eq } from "drizzle-orm"

import { getDb } from "../../db"
import { announcements } from "../../db/schema"
import type { AnnouncementDto } from "../../realtime/protocol"
import { RealtimeEvents } from "../../realtime/protocol"
import { emitSchoolAnnouncements } from "./realtime.emit"

function toDto(row: typeof announcements.$inferSelect): AnnouncementDto {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    status: row.status,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    archivedAt: row.archivedAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function listPublishedAnnouncements(schoolId: string, limit = 30) {
  const db = getDb()
  const rows = await db
    .select()
    .from(announcements)
    .where(and(eq(announcements.schoolId, schoolId), eq(announcements.status, "published")))
    .orderBy(desc(announcements.updatedAt))
    .limit(Math.min(limit, 100))
  return rows.map(toDto)
}

export async function listAnnouncementsForAdmin(schoolId: string, limit = 50) {
  const db = getDb()
  const rows = await db
    .select()
    .from(announcements)
    .where(eq(announcements.schoolId, schoolId))
    .orderBy(desc(announcements.updatedAt))
    .limit(Math.min(limit, 100))
  return rows.map(toDto)
}

/** Foundation hook for future publishing rules; broadcasts only after persistence. */
export async function broadcastAnnouncementEvent(
  schoolId: string,
  tenantId: string,
  row: typeof announcements.$inferSelect,
  event: (typeof RealtimeEvents)[keyof typeof RealtimeEvents],
) {
  emitSchoolAnnouncements(schoolId, event, toDto(row), tenantId)
}