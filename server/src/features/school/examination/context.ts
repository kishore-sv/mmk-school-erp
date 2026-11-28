import { and, eq } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  academicYears,
  examStructureEntries,
  examinations,
  grades,
  sections,
  subjects,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"

export async function assertAcademicYear(schoolId: string, academicYearId: string) {
  const [year] = await getDb()
    .select({ id: academicYears.id })
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, academicYearId)))
    .limit(1)
  if (!year) {
    throw new ApiError(404, "NOT_FOUND", "The academic year was not found.")
  }
}

export async function assertGrade(schoolId: string, gradeId: string) {
  const [grade] = await getDb()
    .select({ id: grades.id })
    .from(grades)
    .where(and(eq(grades.schoolId, schoolId), eq(grades.id, gradeId)))
    .limit(1)
  if (!grade) {
    throw new ApiError(404, "NOT_FOUND", "The grade was not found.")
  }
}

export async function assertSectionScope(
  schoolId: string,
  academicYearId: string,
  gradeId: string,
  sectionId: string,
) {
  await assertAcademicYear(schoolId, academicYearId)
  await assertGrade(schoolId, gradeId)
  const [section] = await getDb()
    .select({ id: sections.id, status: sections.status })
    .from(sections)
    .where(
      and(
        eq(sections.schoolId, schoolId),
        eq(sections.id, sectionId),
        eq(sections.academicYearId, academicYearId),
        eq(sections.gradeId, gradeId),
      ),
    )
    .limit(1)
  if (!section) {
    throw new ApiError(404, "NOT_FOUND", "The section was not found for this academic year and class.")
  }
  if (section.status === "archived") {
    throw new ApiError(400, "INVALID_SECTION", "Archived sections cannot be used for examinations.")
  }
}

export async function getSubjectForSchool(schoolId: string, subjectId: string) {
  const [subject] = await getDb()
    .select()
    .from(subjects)
    .where(and(eq(subjects.schoolId, schoolId), eq(subjects.id, subjectId)))
    .limit(1)
  if (!subject) {
    throw new ApiError(404, "NOT_FOUND", "The subject was not found.")
  }
  if (subject.status === "archived") {
    throw new ApiError(400, "INVALID_SUBJECT", "Archived subjects cannot be used.")
  }
  return subject
}

export async function getStructureEntry(school: ResolvedSchool, id: string) {
  const [row] = await getDb()
    .select()
    .from(examStructureEntries)
    .where(and(eq(examStructureEntries.schoolId, school.id), eq(examStructureEntries.id, id)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The exam structure entry was not found.")
  }
  return row
}

export async function getExamination(school: ResolvedSchool, id: string) {
  const [row] = await getDb()
    .select()
    .from(examinations)
    .where(and(eq(examinations.schoolId, school.id), eq(examinations.id, id)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The examination was not found.")
  }
  return row
}