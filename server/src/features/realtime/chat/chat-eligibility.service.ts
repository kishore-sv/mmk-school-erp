import { and, eq, ilike, inArray, or } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  academicYears,
  classTeacherAssignments,
  grades,
  guardianRelationships,
  parentAccounts,
  parentProfiles,
  sections,
  staffAccounts,
  studentEnrollments,
  students,
} from "../../../db/schema"

export type TeacherContactResult = {
  studentId: string
  studentName: string
  studentNumber: string | null
  parentAccountId: string
  parentProfileId: string
  parentName: string
  relationshipType: string | null
  gradeName: string
  sectionName: string
  conversationId: string | null
}

export async function searchTeacherEligibleContacts(input: {
  schoolId: string
  teacherAccountId: string
  staffId: string
  query?: string
  limit?: number
}): Promise<TeacherContactResult[]> {
  const db = getDb()
  const limit = Math.min(input.limit ?? 30, 50)

  const [activeYear] = await db
    .select({ id: academicYears.id })
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, input.schoolId), eq(academicYears.status, "active")))
    .limit(1)
  if (!activeYear) {
    return []
  }

  const [account] = await db
    .select({ id: staffAccounts.id })
    .from(staffAccounts)
    .where(
      and(
        eq(staffAccounts.id, input.teacherAccountId),
        eq(staffAccounts.staffId, input.staffId),
        eq(staffAccounts.schoolId, input.schoolId),
        eq(staffAccounts.status, "active"),
      ),
    )
    .limit(1)
  if (!account) {
    return []
  }

  const assignments = await db
    .select({ sectionId: classTeacherAssignments.sectionId })
    .from(classTeacherAssignments)
    .where(
      and(
        eq(classTeacherAssignments.schoolId, input.schoolId),
        eq(classTeacherAssignments.staffId, input.staffId),
        eq(classTeacherAssignments.academicYearId, activeYear.id),
        eq(classTeacherAssignments.status, "active"),
      ),
    )
  if (assignments.length === 0) {
    return []
  }
  const sectionIds = assignments.map((a) => a.sectionId)

  const q = input.query?.trim()
  const nameFilter = q
    ? or(
        ilike(students.displayName, `%${q}%`),
        ilike(parentProfiles.fullName, `%${q}%`),
        ilike(students.studentNumber, `%${q}%`),
      )
  : undefined

  const rows = await db
    .select({
      studentId: students.id,
      studentName: students.displayName,
      studentNumber: students.studentNumber,
      parentAccountId: parentAccounts.id,
      parentProfileId: parentProfiles.id,
      parentName: parentProfiles.fullName,
      relationshipType: guardianRelationships.relationshipType,
      gradeName: grades.name,
      sectionName: sections.name,
    })
    .from(studentEnrollments)
    .innerJoin(students, eq(students.id, studentEnrollments.studentId))
    .innerJoin(grades, eq(grades.id, studentEnrollments.gradeId))
    .innerJoin(sections, eq(sections.id, studentEnrollments.sectionId))
    .innerJoin(guardianRelationships, eq(guardianRelationships.studentId, students.id))
    .innerJoin(parentProfiles, eq(parentProfiles.id, guardianRelationships.parentProfileId))
    .innerJoin(
      parentAccounts,
      and(eq(parentAccounts.parentProfileId, parentProfiles.id), eq(parentAccounts.status, "active")),
    )
  .where(
    and(
      eq(studentEnrollments.schoolId, input.schoolId),
      eq(studentEnrollments.academicYearId, activeYear.id),
      eq(studentEnrollments.status, "active"),
      eq(guardianRelationships.schoolId, input.schoolId),
      eq(guardianRelationships.status, "active"),
      inArray(studentEnrollments.sectionId, sectionIds),
      nameFilter,
    ),
  )
    .limit(limit)

  const results: TeacherContactResult[] = []
  for (const row of rows) {
    results.push({
      ...row,
      conversationId: null,
    })
  }
  return results
}