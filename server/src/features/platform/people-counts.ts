import { eq, sql } from "drizzle-orm"

import type { Database } from "../../db"
import { staffProfiles, students } from "../../db/schema"

export async function getPlatformPeopleTotals(db: Pick<Database, "select">) {
  const [studentRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(students)
    .where(eq(students.status, "active"))
  const [teacherRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(staffProfiles)
    .where(eq(staffProfiles.status, "active"))

  return {
    students: studentRow?.total ?? 0,
    teachers: teacherRow?.total ?? 0,
    available: true,
  }
}

export async function getPeopleCountsBySchool(db: Pick<Database, "select">) {
  const studentRows = await db
    .select({
      schoolId: students.schoolId,
      total: sql<number>`count(*)::int`,
    })
    .from(students)
    .where(eq(students.status, "active"))
    .groupBy(students.schoolId)

  const teacherRows = await db
    .select({
      schoolId: staffProfiles.schoolId,
      total: sql<number>`count(*)::int`,
    })
    .from(staffProfiles)
    .where(eq(staffProfiles.status, "active"))
    .groupBy(staffProfiles.schoolId)

  const studentsBySchool = new Map(studentRows.map((row) => [row.schoolId, row.total]))
  const teachersBySchool = new Map(teacherRows.map((row) => [row.schoolId, row.total]))

  return { studentsBySchool, teachersBySchool }
}