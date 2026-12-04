import { and, asc, eq, sql } from "drizzle-orm"

import { getDb } from "../../../db"
import { academicYears, chatConversations, grades, sections } from "../../../db/schema"

/** Stable 0-based index per section among all class groups in a school; clients use `index % 10` for color. */
export async function buildClassGroupColorIndexMap(schoolId: string): Promise<Map<string, number>> {
  const rows = await getDb()
    .select({
      sectionId: chatConversations.sectionId,
    })
    .from(chatConversations)
    .innerJoin(grades, eq(grades.id, chatConversations.gradeId))
    .innerJoin(sections, eq(sections.id, chatConversations.sectionId))
    .innerJoin(academicYears, eq(academicYears.id, chatConversations.academicYearId))
    .where(and(eq(chatConversations.schoolId, schoolId), eq(chatConversations.conversationType, "CLASS_GROUP")))
    .orderBy(
      sql`CASE ${academicYears.status} WHEN 'active' THEN 0 WHEN 'upcoming' THEN 1 ELSE 2 END`,
      asc(academicYears.startDate),
      asc(grades.displayOrder),
      asc(grades.name),
      asc(sections.name),
    )

  const map = new Map<string, number>()
  let index = 0
  for (const row of rows) {
    if (!row.sectionId || map.has(row.sectionId)) {
      continue
    }
    map.set(row.sectionId, index)
    index += 1
  }
  return map
}