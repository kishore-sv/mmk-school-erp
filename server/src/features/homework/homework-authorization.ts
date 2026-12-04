import { and, eq, inArray, or, sql } from "drizzle-orm"

import { getDb } from "../../db"
import {
  classTeacherAssignments,
  grades,
  sections,
  subjects,
  teacherSubjectAssignments,
  teacherSectionAssignments,
} from "../../db/schema"
import { ApiError } from "../platform/errors"

type ScopeInput = {
  academicYearId: string
  gradeId: string
  sectionId: string
  subjectId: string
}

export async function assertSectionBelongsToSchool(
  schoolId: string,
  academicYearId: string,
  gradeId: string,
  sectionId: string,
) {
  const db = getDb()
  const [row] = await db
    .select({ id: sections.id })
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
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The section was not found for this academic year and class.")
  }
}

export async function assertTeacherCanManageHomework(schoolId: string, staffId: string, input: ScopeInput) {
  await assertSectionBelongsToSchool(schoolId, input.academicYearId, input.gradeId, input.sectionId)

  const db = getDb()
  const [subjectRow] = await db
    .select({ id: teacherSubjectAssignments.id })
    .from(teacherSubjectAssignments)
    .where(
      and(
        eq(teacherSubjectAssignments.schoolId, schoolId),
        eq(teacherSubjectAssignments.staffId, staffId),
        eq(teacherSubjectAssignments.academicYearId, input.academicYearId),
        eq(teacherSubjectAssignments.subjectId, input.subjectId),
        eq(teacherSubjectAssignments.status, "active"),
        or(
          sql`${teacherSubjectAssignments.sectionId} is null`,
          eq(teacherSubjectAssignments.sectionId, input.sectionId),
        ),
        or(sql`${teacherSubjectAssignments.gradeId} is null`, eq(teacherSubjectAssignments.gradeId, input.gradeId)),
      ),
    )
    .limit(1)
  if (!subjectRow) {
    throw new ApiError(403, "FORBIDDEN", "You are not assigned to teach this subject for the selected class.")
  }

  const [sectionRow] = await db
    .select({ id: teacherSectionAssignments.id })
    .from(teacherSectionAssignments)
    .where(
      and(
        eq(teacherSectionAssignments.schoolId, schoolId),
        eq(teacherSectionAssignments.staffId, staffId),
        eq(teacherSectionAssignments.academicYearId, input.academicYearId),
        eq(teacherSectionAssignments.sectionId, input.sectionId),
        eq(teacherSectionAssignments.status, "active"),
      ),
    )
    .limit(1)

  const [classTeacherRow] = await db
    .select({ id: classTeacherAssignments.id })
    .from(classTeacherAssignments)
    .where(
      and(
        eq(classTeacherAssignments.schoolId, schoolId),
        eq(classTeacherAssignments.staffId, staffId),
        eq(classTeacherAssignments.academicYearId, input.academicYearId),
        eq(classTeacherAssignments.sectionId, input.sectionId),
        eq(classTeacherAssignments.status, "active"),
      ),
    )
    .limit(1)

  const [explicitSectionSubject] = await db
    .select({ id: teacherSubjectAssignments.id })
    .from(teacherSubjectAssignments)
    .where(
      and(
        eq(teacherSubjectAssignments.schoolId, schoolId),
        eq(teacherSubjectAssignments.staffId, staffId),
        eq(teacherSubjectAssignments.academicYearId, input.academicYearId),
        eq(teacherSubjectAssignments.subjectId, input.subjectId),
        eq(teacherSubjectAssignments.sectionId, input.sectionId),
        eq(teacherSubjectAssignments.status, "active"),
      ),
    )
    .limit(1)

  if (!sectionRow && !classTeacherRow && !explicitSectionSubject) {
    throw new ApiError(403, "FORBIDDEN", "You are not assigned to this section.")
  }
}

export async function listTeacherHomeworkScopes(schoolId: string, staffId: string, academicYearId: string) {
  const db = getDb()
  const subjectRows = await db
    .select({
      subjectId: teacherSubjectAssignments.subjectId,
      gradeId: teacherSubjectAssignments.gradeId,
      sectionId: teacherSubjectAssignments.sectionId,
    })
    .from(teacherSubjectAssignments)
    .where(
      and(
        eq(teacherSubjectAssignments.schoolId, schoolId),
        eq(teacherSubjectAssignments.staffId, staffId),
        eq(teacherSubjectAssignments.academicYearId, academicYearId),
        eq(teacherSubjectAssignments.status, "active"),
      ),
    )

  const sectionRows = await db
    .select({
      gradeId: teacherSectionAssignments.gradeId,
      sectionId: teacherSectionAssignments.sectionId,
    })
    .from(teacherSectionAssignments)
    .where(
      and(
        eq(teacherSectionAssignments.schoolId, schoolId),
        eq(teacherSectionAssignments.staffId, staffId),
        eq(teacherSectionAssignments.academicYearId, academicYearId),
        eq(teacherSectionAssignments.status, "active"),
      ),
    )

  const classTeacherRows = await db
    .select({
      gradeId: classTeacherAssignments.gradeId,
      sectionId: classTeacherAssignments.sectionId,
    })
    .from(classTeacherAssignments)
    .where(
      and(
        eq(classTeacherAssignments.schoolId, schoolId),
        eq(classTeacherAssignments.staffId, staffId),
        eq(classTeacherAssignments.academicYearId, academicYearId),
        eq(classTeacherAssignments.status, "active"),
      ),
    )

  const allowedSections = new Map<string, { gradeId: string; sectionId: string }>()
  for (const row of [...sectionRows, ...classTeacherRows]) {
    allowedSections.set(row.sectionId, { gradeId: row.gradeId, sectionId: row.sectionId })
  }

  const subjectBySection = new Map<string, Set<string>>()
  for (const row of subjectRows) {
    if (row.sectionId) {
      const bucket = subjectBySection.get(row.sectionId) ?? new Set<string>()
      bucket.add(row.subjectId)
      subjectBySection.set(row.sectionId, bucket)
      allowedSections.set(row.sectionId, { gradeId: row.gradeId ?? "", sectionId: row.sectionId })
      continue
    }
    if (row.gradeId) {
      for (const section of allowedSections.values()) {
        if (section.gradeId === row.gradeId) {
          const bucket = subjectBySection.get(section.sectionId) ?? new Set<string>()
          bucket.add(row.subjectId)
          subjectBySection.set(section.sectionId, bucket)
        }
      }
    }
  }

  const sectionIds = [...allowedSections.values()].map((row) => row.sectionId)
  const sectionLabels =
    sectionIds.length === 0
      ? []
      : await db
          .select({
            sectionId: sections.id,
            gradeId: sections.gradeId,
            sectionName: sections.name,
            gradeName: grades.name,
          })
          .from(sections)
          .innerJoin(grades, eq(grades.id, sections.gradeId))
          .where(and(eq(sections.schoolId, schoolId), inArray(sections.id, sectionIds)))

  const subjectNameRows =
    sectionIds.length === 0
      ? []
      : await db
          .select({ id: subjects.id, name: subjects.name, code: subjects.code })
          .from(subjects)
          .where(eq(subjects.schoolId, schoolId))

  const subjectLabel = new Map(subjectNameRows.map((row) => [row.id, `${row.name} (${row.code})`]))

  return {
    sections: sectionLabels.map((row) => ({
      gradeId: row.gradeId,
      sectionId: row.sectionId,
      label: `${row.gradeName} · ${row.sectionName}`,
    })),
    subjectsBySection: Object.fromEntries(
      [...subjectBySection.entries()].map(([sectionId, subjectIds]) => [
        sectionId,
        [...subjectIds].map((id) => ({ id, label: subjectLabel.get(id) ?? id })),
      ]),
    ),
  }
}