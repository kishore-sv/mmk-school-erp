import { and, count, eq, inArray } from "drizzle-orm"

import { getDb } from "../../../db"
import { classTeacherAssignments, studentEnrollments } from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { listTeacherHomeworkScopes } from "../../homework/homework-authorization"
import { getActiveAcademicYear } from "../academic-years/academic-years.service"
import { ApiError } from "../../platform/errors"

async function activeYearOrThrow(schoolId: string) {
  const year = await getActiveAcademicYear(schoolId)
  if (!year) {
    throw new ApiError(404, "NO_ACTIVE_YEAR", "No active academic year is set for this school.")
  }
  return year
}

export async function portalTeacherClasses(school: ResolvedSchool, staffId: string) {
  const year = await activeYearOrThrow(school.id)
  const scopes = await listTeacherHomeworkScopes(school.id, staffId, year.id)
  const sectionIds = scopes.sections.map((row) => row.sectionId)

  const db = getDb()

  const classTeacherRows =
    sectionIds.length === 0
      ? []
      : await db
          .select({ sectionId: classTeacherAssignments.sectionId })
          .from(classTeacherAssignments)
          .where(
            and(
              eq(classTeacherAssignments.schoolId, school.id),
              eq(classTeacherAssignments.staffId, staffId),
              eq(classTeacherAssignments.academicYearId, year.id),
              eq(classTeacherAssignments.status, "active"),
              inArray(classTeacherAssignments.sectionId, sectionIds),
            ),
          )

  const classTeacherSectionIds = new Set(classTeacherRows.map((row) => row.sectionId))

  const enrollmentCounts =
    sectionIds.length === 0
      ? []
      : await db
          .select({
            sectionId: studentEnrollments.sectionId,
            studentCount: count(),
          })
          .from(studentEnrollments)
          .where(
            and(
              eq(studentEnrollments.schoolId, school.id),
              eq(studentEnrollments.academicYearId, year.id),
              eq(studentEnrollments.status, "active"),
              inArray(studentEnrollments.sectionId, sectionIds),
            ),
          )
          .groupBy(studentEnrollments.sectionId)

  const studentsBySection = new Map(
    enrollmentCounts.map((row) => [row.sectionId, Number(row.studentCount)]),
  )

  return {
    academicYear: { id: year.id, name: year.name },
    classes: scopes.sections.map((section) => ({
      gradeId: section.gradeId,
      sectionId: section.sectionId,
      label: section.label,
      isClassTeacher: classTeacherSectionIds.has(section.sectionId),
      studentCount: studentsBySection.get(section.sectionId) ?? 0,
      subjects: scopes.subjectsBySection[section.sectionId] ?? [],
    })),
  }
}