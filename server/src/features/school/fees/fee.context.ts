import { and, eq } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  academicYears,
  feeHeads,
  feeStructures,
  grades,
  sections,
  studentFeeAssignments,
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
    throw new ApiError(400, "INVALID_SECTION", "Archived sections cannot be used for fee structures.")
  }
}

export async function getFeeHead(schoolId: string, headId: string) {
  const [row] = await getDb()
    .select()
    .from(feeHeads)
    .where(and(eq(feeHeads.schoolId, schoolId), eq(feeHeads.id, headId)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The fee head was not found.")
  }
  return row
}

export async function getFeeStructure(school: ResolvedSchool, structureId: string) {
  const [row] = await getDb()
    .select()
    .from(feeStructures)
    .where(and(eq(feeStructures.schoolId, school.id), eq(feeStructures.id, structureId)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The fee structure was not found.")
  }
  return row
}

export async function getFeeAssignment(school: ResolvedSchool, assignmentId: string) {
  const [row] = await getDb()
    .select()
    .from(studentFeeAssignments)
    .where(
      and(eq(studentFeeAssignments.schoolId, school.id), eq(studentFeeAssignments.id, assignmentId)),
    )
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The fee assignment was not found.")
  }
  return row
}