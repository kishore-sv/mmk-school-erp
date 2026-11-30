import { and, asc, count, eq, inArray } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  academicYears,
  examStructureEntries,
  examinationMarksAssignments,
  examinationMarksSubmissions,
  examinationStudentSubjectResults,
  examinations,
  grades,
  sections,
  subjects,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { getActiveAcademicYear } from "../academic-years/academic-years.service"
import type { MarksDraftSave } from "../examination/examination.schemas"
import * as marks from "../examination/marks.service"

const TEACHER_VISIBLE_EXAM_STATUSES = ["marks_entry_open", "marks_entry_closed", "under_review", "approved"] as const

export async function portalTeacherMarksQueue(school: ResolvedSchool, staffId: string) {
  const year = await getActiveAcademicYear(school.id)
  if (!year) {
    throw new ApiError(404, "NO_ACTIVE_YEAR", "No active academic year is set for this school.")
  }

  const db = getDb()
  const rows = await db
    .select({
      submission: examinationMarksSubmissions,
      assignment: examinationMarksAssignments,
      examination: examinations,
      subjectName: subjects.name,
      structureName: examStructureEntries.name,
      gradeName: grades.name,
      sectionName: sections.name,
      yearName: academicYears.name,
    })
    .from(examinationMarksAssignments)
    .innerJoin(
      examinationMarksSubmissions,
      eq(examinationMarksSubmissions.assignmentId, examinationMarksAssignments.id),
    )
    .innerJoin(examinations, eq(examinations.id, examinationMarksAssignments.examinationId))
    .innerJoin(subjects, eq(subjects.id, examinationMarksAssignments.subjectId))
    .innerJoin(examStructureEntries, eq(examStructureEntries.id, examinations.structureEntryId))
    .innerJoin(grades, eq(grades.id, examinations.gradeId))
    .innerJoin(sections, eq(sections.id, examinations.sectionId))
    .innerJoin(academicYears, eq(academicYears.id, examinations.academicYearId))
    .where(
      and(
        eq(examinationMarksAssignments.schoolId, school.id),
        eq(examinationMarksAssignments.evaluatorStaffId, staffId),
        eq(examinations.academicYearId, year.id),
        inArray(examinations.status, [...TEACHER_VISIBLE_EXAM_STATUSES]),
      ),
    )
    .orderBy(asc(examStructureEntries.displayOrder), asc(subjects.name))

  const submissionIds = rows.map((row) => row.submission.id)
  const filledCounts =
    submissionIds.length > 0
      ? await db
          .select({
            submissionId: examinationStudentSubjectResults.submissionId,
            total: count(),
          })
          .from(examinationStudentSubjectResults)
          .where(
            and(
              eq(examinationStudentSubjectResults.schoolId, school.id),
              inArray(examinationStudentSubjectResults.submissionId, submissionIds),
            ),
          )
          .groupBy(examinationStudentSubjectResults.submissionId)
      : []
  const filledBySubmission = new Map(filledCounts.map((row) => [row.submissionId, Number(row.total)]))

  return {
    academicYearName: year.name,
    items: rows.map((row) => ({
      submissionId: row.submission.id,
      examinationId: row.examination.id,
      examinationName: row.structureName,
      academicYearName: row.yearName,
      gradeName: row.gradeName,
      sectionName: row.sectionName,
      subjectName: row.subjectName,
      eligibleStudents: row.assignment.eligibleStudentCount,
      enteredStudents: filledBySubmission.get(row.submission.id) ?? 0,
      submissionStatus: row.submission.status,
      examinationStatus: row.examination.status,
      marksEntryOpensAt: row.examination.marksEntryOpensAt?.toISOString() ?? null,
      marksEntryClosesAt: row.examination.marksEntryClosesAt?.toISOString() ?? null,
      editable:
        row.examination.status === "marks_entry_open" &&
        ["not_started", "draft", "correction_required"].includes(row.submission.status),
    })),
  }
}

export async function portalTeacherMarksSubmission(school: ResolvedSchool, staffId: string, submissionId: string) {
  const context = await marks.assertEvaluatorAccess(school, submissionId, staffId)
  const detail = await marks.getMarksSubmissionDetail(school, submissionId)
  const db = getDb()
  const [examLabel] = await db
    .select({ structureName: examStructureEntries.name, gradeName: grades.name, sectionName: sections.name })
    .from(examinations)
    .innerJoin(examStructureEntries, eq(examStructureEntries.id, examinations.structureEntryId))
    .innerJoin(grades, eq(grades.id, examinations.gradeId))
    .innerJoin(sections, eq(sections.id, examinations.sectionId))
    .where(and(eq(examinations.schoolId, school.id), eq(examinations.id, context.examination.id)))
    .limit(1)
  return {
    ...detail,
    examinationId: context.examination.id,
    examinationName: examLabel?.structureName ?? "Examination",
    classLabel: examLabel ? `${examLabel.gradeName} ${examLabel.sectionName}` : null,
    examinationStatus: context.examination.status,
    marksEntryOpensAt: context.examination.marksEntryOpensAt?.toISOString() ?? null,
    marksEntryClosesAt: context.examination.marksEntryClosesAt?.toISOString() ?? null,
    returnReason: context.submission.returnReason,
    editable:
      context.examination.status === "marks_entry_open" &&
      ["not_started", "draft", "correction_required"].includes(context.submission.status),
  }
}

export async function portalTeacherSaveMarksDraft(
  school: ResolvedSchool,
  staffId: string,
  submissionId: string,
  body: MarksDraftSave,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const saved = await marks.saveMarksDraftForStaff(school, staffId, submissionId, body, meta)
  const context = await marks.assertEvaluatorAccess(school, submissionId, staffId)
  return {
    ...saved,
    examinationStatus: context.examination.status,
    editable: true,
  }
}

export async function portalTeacherSubmitMarks(
  school: ResolvedSchool,
  staffId: string,
  submissionId: string,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const saved = await marks.submitMarksForStaff(school, staffId, submissionId, meta)
  return {
    ...saved,
    editable: false,
  }
}