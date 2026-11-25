import { eq } from "drizzle-orm"

import { getDb } from "../../../db"
import { schoolWorkingDays } from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { insertSchoolAudit } from "../audit"
import type { WorkingDaysUpdate } from "./working-days.schemas"

const DEFAULT_PATTERN: Array<{ dayOfWeek: number; isWorking: boolean }> = [
  { dayOfWeek: 0, isWorking: false },
  { dayOfWeek: 1, isWorking: true },
  { dayOfWeek: 2, isWorking: true },
  { dayOfWeek: 3, isWorking: true },
  { dayOfWeek: 4, isWorking: true },
  { dayOfWeek: 5, isWorking: true },
  { dayOfWeek: 6, isWorking: false },
]

export async function listWorkingDays(school: ResolvedSchool) {
  const db = getDb()
  const rows = await db.select().from(schoolWorkingDays).where(eq(schoolWorkingDays.schoolId, school.id))
  if (rows.length === 0) {
    await db.insert(schoolWorkingDays).values(
      DEFAULT_PATTERN.map((day) => ({
        schoolId: school.id,
        dayOfWeek: day.dayOfWeek,
        isWorking: day.isWorking,
      })),
    )
    return DEFAULT_PATTERN
  }
  return rows
    .map((row) => ({ dayOfWeek: row.dayOfWeek, isWorking: row.isWorking }))
    .sort((a, b) => a.dayOfWeek - b.dayOfWeek)
}

export async function updateWorkingDays(
  school: ResolvedSchool,
  actorId: string,
  body: WorkingDaysUpdate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const before = await listWorkingDays(school)
  const db = getDb()
  for (const day of body.days) {
    await db
      .insert(schoolWorkingDays)
      .values({
        schoolId: school.id,
        dayOfWeek: day.dayOfWeek,
        isWorking: day.isWorking,
      })
      .onConflictDoUpdate({
        target: [schoolWorkingDays.schoolId, schoolWorkingDays.dayOfWeek],
        set: { isWorking: day.isWorking, updatedAt: new Date() },
      })
  }
  const after = await listWorkingDays(school)
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.working_days_updated",
    entityType: "school_working_days",
    entityId: school.id,
    beforeData: before,
    afterData: after,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return after
}