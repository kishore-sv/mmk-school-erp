import { and, desc, eq } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  examStructureEntries,
  examinationMarksAssignments,
  examinationMarksSubmissions,
  examinationPublications,
  examinationStudentSubjectResults,
  examinationSubjectConfigs,
  examinations,
  grades,
  sections,
  studentEnrollments,
  students,
  subjects,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { notifyExaminationResultsPublished } from "../academic-notifications/examination-notifications.service"
import { insertSchoolAudit } from "../audit"
import { log } from "../../../utils/logger"
import { gradeLabelForPercentage, loadGradingForSchool, resultStatusFromPercentage } from "./grading-calc"

export async function listPublishedExaminations(
  school: ResolvedSchool,
  filters: { academicYearId?: string; gradeId?: string; sectionId?: string },
) {
  const db = getDb()
  const conditions = [eq(examinations.schoolId, school.id), eq(examinations.status, "published")]
  if (filters.academicYearId) {
    conditions.push(eq(examinations.academicYearId, filters.academicYearId))
  }
  if (filters.gradeId) {
    conditions.push(eq(examinations.gradeId, filters.gradeId))
  }
  if (filters.sectionId) {
    conditions.push(eq(examinations.sectionId, filters.sectionId))
  }
  const rows = await db
    .select({
      examination: examinations,
      structureName: examStructureEntries.name,
      gradeName: grades.name,
      sectionName: sections.name,
      publication: examinationPublications,
    })
    .from(examinations)
    .innerJoin(examStructureEntries, eq(examStructureEntries.id, examinations.structureEntryId))
    .innerJoin(grades, eq(grades.id, examinations.gradeId))
    .innerJoin(sections, eq(sections.id, examinations.sectionId))
    .innerJoin(examinationPublications, eq(examinationPublications.examinationId, examinations.id))
    .where(and(...conditions, eq(examinationPublications.status, "published")))
    .orderBy(desc(examinationPublications.publishedAt))
  return {
    items: rows.map((row) => ({
      examinationId: row.examination.id,
      examinationName: row.structureName,
      academicYearId: row.examination.academicYearId,
      gradeName: row.gradeName,
      sectionName: row.sectionName,
      publishedAt: row.publication.publishedAt.toISOString(),
      publicationId: row.publication.id,
      versionNumber: row.publication.versionNumber,
    })),
  }
}

export async function publicationPreview(school: ResolvedSchool, examinationId: string) {
  const db = getDb()
  const [exam] = await db
    .select()
    .from(examinations)
    .where(and(eq(examinations.schoolId, school.id), eq(examinations.id, examinationId)))
    .limit(1)
  if (!exam) {
    throw new ApiError(404, "NOT_FOUND", "The examination was not found.")
  }
  const submissions = await db
    .select({ submission: examinationMarksSubmissions, subjectName: subjects.name })
    .from(examinationMarksAssignments)
    .innerJoin(
      examinationMarksSubmissions,
      eq(examinationMarksSubmissions.assignmentId, examinationMarksAssignments.id),
    )
    .innerJoin(subjects, eq(subjects.id, examinationMarksAssignments.subjectId))
    .where(
      and(
        eq(examinationMarksAssignments.schoolId, school.id),
        eq(examinationMarksAssignments.examinationId, examinationId),
      ),
    )
  const pending = submissions.filter((row) => row.submission.status !== "approved")
  const enrollments = await db
    .select({ id: studentEnrollments.id })
    .from(studentEnrollments)
    .where(
      and(
        eq(studentEnrollments.schoolId, school.id),
        eq(studentEnrollments.academicYearId, exam.academicYearId),
        eq(studentEnrollments.gradeId, exam.gradeId),
        eq(studentEnrollments.sectionId, exam.sectionId),
        eq(studentEnrollments.status, "active"),
      ),
    )
  const subjectConfigs = await db
    .select()
    .from(examinationSubjectConfigs)
    .where(
      and(eq(examinationSubjectConfigs.schoolId, school.id), eq(examinationSubjectConfigs.examinationId, examinationId)),
    )
  const results = await db
    .select()
    .from(examinationStudentSubjectResults)
    .where(
      and(
        eq(examinationStudentSubjectResults.schoolId, school.id),
        eq(examinationStudentSubjectResults.examinationId, examinationId),
      ),
    )
  return {
    examinationId,
    totalStudents: enrollments.length,
    totalSubjects: subjectConfigs.length,
    approvedSubmissions: submissions.length - pending.length,
    pendingSubmissions: pending.map((row) => ({
      subjectName: row.subjectName,
      status: row.submission.status,
    })),
    missingMarks: Math.max(0, enrollments.length * subjectConfigs.length - results.length),
    absentStudents: results.filter((row) => row.status === "absent").length,
    exemptStudents: results.filter((row) => row.status === "exempt").length,
    blockingErrors:
      pending.length > 0
        ? ["All subject submissions must be approved before publication."]
        : enrollments.length * subjectConfigs.length > results.length
          ? ["Some student marks are still missing."]
          : [],
  }
}

async function buildResultsSnapshot(schoolId: string, examinationId: string) {
  const db = getDb()
  const configs = await db
    .select({
      config: examinationSubjectConfigs,
      subjectName: subjects.name,
    })
    .from(examinationSubjectConfigs)
    .innerJoin(subjects, eq(subjects.id, examinationSubjectConfigs.subjectId))
    .where(and(eq(examinationSubjectConfigs.schoolId, schoolId), eq(examinationSubjectConfigs.examinationId, examinationId)))
  const results = await db
    .select({
      result: examinationStudentSubjectResults,
      enrollment: studentEnrollments,
      student: students,
    })
    .from(examinationStudentSubjectResults)
    .innerJoin(studentEnrollments, eq(studentEnrollments.id, examinationStudentSubjectResults.studentEnrollmentId))
    .innerJoin(students, eq(students.id, studentEnrollments.studentId))
    .where(
      and(
        eq(examinationStudentSubjectResults.schoolId, schoolId),
        eq(examinationStudentSubjectResults.examinationId, examinationId),
      ),
    )
  const configsBySubject = new Map(configs.map((row) => [row.config.subjectId, row]))
  const byEnrollment = new Map<string, Array<(typeof results)[number]>>()
  for (const row of results) {
    const list = byEnrollment.get(row.enrollment.id) ?? []
    list.push(row)
    byEnrollment.set(row.enrollment.id, list)
  }
  const grading = await loadGradingForSchool(schoolId)
  const studentsSnapshot = []
  for (const [enrollmentId, lines] of byEnrollment) {
    const sample = lines[0]
    if (!sample) {
      continue
    }
    let totalMax = 0
    let totalObtained = 0
    const subjectLines = []
    for (const line of lines) {
      const config = configsBySubject.get(line.result.subjectId)
      if (!config || !config.config.includeInFinal) {
        continue
      }
      totalMax += config.config.maxMarks
      const obtained =
        line.result.status === "present" && line.result.marksObtained != null
          ? Number(line.result.marksObtained)
          : 0
      totalObtained += obtained
      const percentage = config.config.maxMarks > 0 ? (obtained / config.config.maxMarks) * 100 : 0
      subjectLines.push({
        subjectId: line.result.subjectId,
        subjectName: config.subjectName,
        maxMarks: config.config.maxMarks,
        obtained,
        percentage,
        grade: gradeLabelForPercentage(percentage, grading.bands),
        status: line.result.status,
      })
    }
    const overallPercentage = totalMax > 0 ? (totalObtained / totalMax) * 100 : 0
    studentsSnapshot.push({
      enrollmentId,
      studentId: sample.student.id,
      studentName: sample.student.displayName,
      studentNumber: sample.student.studentNumber,
      rollNumber: sample.enrollment.rollNumber,
      subjects: subjectLines,
      totalMax,
      totalObtained,
      percentage: overallPercentage,
      grade: gradeLabelForPercentage(overallPercentage, grading.bands),
      resultStatus: resultStatusFromPercentage(overallPercentage, grading.passPercentage),
    })
  }
  return {
    grading,
    students: studentsSnapshot,
  }
}

export async function publishExaminationResults(
  school: ResolvedSchool,
  actorAdminId: string,
  examinationId: string,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const preview = await publicationPreview(school, examinationId)
  if (preview.blockingErrors.length > 0) {
    throw new ApiError(400, "PUBLICATION_BLOCKED", preview.blockingErrors.join(" "))
  }
  const snapshot = await buildResultsSnapshot(school.id, examinationId)
  const db = getDb()
  await db.transaction(async (tx) => {
    const [prior] = await tx
      .select({ version: examinationPublications.versionNumber })
      .from(examinationPublications)
      .where(
        and(eq(examinationPublications.schoolId, school.id), eq(examinationPublications.examinationId, examinationId)),
      )
      .orderBy(desc(examinationPublications.versionNumber))
      .limit(1)
    const nextVersion = (prior?.version ?? 0) + 1
    if (prior) {
      await tx
        .update(examinationPublications)
        .set({ status: "superseded", updatedAt: new Date() })
        .where(
          and(
            eq(examinationPublications.schoolId, school.id),
            eq(examinationPublications.examinationId, examinationId),
            eq(examinationPublications.status, "published"),
          ),
        )
    }
    const [publication] = await tx
      .insert(examinationPublications)
      .values({
        schoolId: school.id,
        examinationId,
        versionNumber: nextVersion,
        publishedByAdminId: actorAdminId,
        gradingPassPercentage: snapshot.grading.passPercentage,
        gradingBandsSnapshot: snapshot.grading.bands,
        resultsSnapshot: snapshot.students,
      })
      .returning()
    await tx
      .update(examinations)
      .set({ status: "published", updatedAt: new Date() })
      .where(and(eq(examinations.schoolId, school.id), eq(examinations.id, examinationId)))
    await insertSchoolAudit(getDb(), {
      schoolId: school.id,
      actorAdminId,
      action: "examination.results_published",
      entityType: "examination_publication",
      entityId: publication?.id,
      afterData: { examinationId, versionNumber: nextVersion },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
  })
  const previewAfterPublish = await publicationPreview(school, examinationId)
  void notifyExaminationResultsPublished(school, examinationId).catch((error) => {
    log("error", "examination results published notifications failed", {
      examinationId,
      schoolId: school.id,
      error: error instanceof Error ? error.message : String(error),
    })
  })
  return previewAfterPublish
}