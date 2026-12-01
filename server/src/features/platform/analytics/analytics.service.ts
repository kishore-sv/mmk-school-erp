import { asc, eq, sql } from "drizzle-orm"

import { getDb } from "../../../db"
import { schoolCommercialTerms, schools } from "../../../db/schema"
import { getPeopleCountsBySchool, getPlatformPeopleTotals } from "../people-counts"

export async function getAnalytics() {
  const db = getDb()
  const [schoolCounts] = await db
    .select({
      total: sql<number>`count(*)::int`,
      active: sql<number>`count(*) filter (where ${schools.status} = 'active')::int`,
      suspended: sql<number>`count(*) filter (where ${schools.status} = 'suspended')::int`,
      archived: sql<number>`count(*) filter (where ${schools.status} = 'archived')::int`,
    })
    .from(schools)
  const [subscriptions] = await db
    .select({
      active: sql<number>`count(*) filter (where ${schoolCommercialTerms.status} = 'active')::int`,
    })
    .from(schoolCommercialTerms)

  const people = await getPlatformPeopleTotals(db)
  const { studentsBySchool, teachersBySchool } = await getPeopleCountsBySchool(db)

  const schoolRows = await db
    .select({
      id: schools.id,
      name: schools.name,
      schoolCode: schools.schoolCode,
      status: schools.status,
      subscriptionStatus: schoolCommercialTerms.status,
      createdAt: schools.createdAt,
    })
    .from(schools)
    .innerJoin(schoolCommercialTerms, eq(schoolCommercialTerms.schoolId, schools.id))
    .orderBy(asc(schools.name))

  return {
    totals: {
      schools: schoolCounts?.total ?? 0,
      activeSchools: schoolCounts?.active ?? 0,
      suspendedSchools: schoolCounts?.suspended ?? 0,
      archivedSchools: schoolCounts?.archived ?? 0,
      students: people.students,
      teachers: people.teachers,
      activeSubscriptions: subscriptions?.active ?? 0,
    },
    schools: schoolRows.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
      students: studentsBySchool.get(row.id) ?? 0,
      teachers: teachersBySchool.get(row.id) ?? 0,
    })),
  }
}