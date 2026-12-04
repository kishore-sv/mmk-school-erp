import { and, asc, count, eq, inArray } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  examinationMarksAssignments,
  examinationMarksSubmissionRevisions,
  examinationMarksSubmissions,
  examinationStudentSubjectResults,
  examinationSubjectConfigs,
  examinations,
  staffProfiles,
  studentEnrollments,
  students,
  subjects,
  teacherSubjectAssignments,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { notifyExaminationMarksSubmitted } from "../academic-notifications/examination-notifications.service"
import { insertSchoolAudit } from "../audit"
import type { AdminMarksCorrection, MarksDraftSave } from "./examination.schemas"

async function resolveEvaluatorStaffId(
  schoolId: string,
  academicYearId: string,
  gradeId: string,
  sectionId: string,
  subjectId: string,
) {
  const db = getDb()
  const [assignment] = await db
    .select()
    .from(teacherSubjectAssignments)
    .where(
      and(
        eq(teacherSubjectAssignments.schoolId, schoolId),
        eq(teacherSubjectAssignments.academicYearId, academicYearId),
        eq(teacherSubjectAssignments.subjectId, subjectId),
        eq(teacherSubjectAssignments.status, "active"),
        eq(teacherSubjectAssignments.sectionId, sectionId),
      ),
    )
    .limit(1)
  if (assignment) {
    return {
      staffId: assignment.staffId,
      source: "teacher_assignment" as const,
      teacherAssignmentId: assignment.id,
    }
  }
  const [broader] = await db
    .select()
    .from(teacherSubjectAssignments)
    .where(
      and(
        eq(teacherSubjectAssignments.schoolId, schoolId),
        eq(teacherSubjectAssignments.academicYearId, academicYearId),
        eq(teacherSubjectAssignments.subjectId, subjectId),
        eq(teacherSubjectAssignments.status, "active"),
        eq(teacherSubjectAssignments.gradeId, gradeId),
      ),
    )
    .limit(1)
  if (broader) {
    return {
      staffId: broader.staffId,
      source: "teacher_assignment" as const,
      teacherAssignmentId: broader.id,
    }
  }
  throw new ApiError(
    400,
    "NO_EVALUATOR",
    "No teacher assignment was found for this subject. Assign a teacher before opening marks entry.",
  )
}

export async function ensureMarksAssignmentsForExamination(school: ResolvedSchool, examinationId: string) {
  const db = getDb()
  const [exam] = await db
    .select()
    .from(examinations)
    .where(and(eq(examinations.schoolId, school.id), eq(examinations.id, examinationId)))
    .limit(1)
  if (!exam) {
    throw new ApiError(404, "NOT_FOUND", "The examination was not found.")
  }
  const subjectConfigs = await db
    .select()
    .from(examinationSubjectConfigs)
    .where(
      and(eq(examinationSubjectConfigs.schoolId, school.id), eq(examinationSubjectConfigs.examinationId, examinationId)),
    )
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
  const eligibleCount = enrollments.length
  for (const config of subjectConfigs) {
    const existing = await db
      .select({ id: examinationMarksAssignments.id })
      .from(examinationMarksAssignments)
      .where(
        and(
          eq(examinationMarksAssignments.schoolId, school.id),
          eq(examinationMarksAssignments.examinationId, examinationId),
          eq(examinationMarksAssignments.subjectId, config.subjectId),
        ),
      )
      .limit(1)
    if (existing.length > 0) {
      continue
    }
    const evaluator = await resolveEvaluatorStaffId(
      school.id,
      exam.academicYearId,
      exam.gradeId,
      exam.sectionId,
      config.subjectId,
    )
    const [assignment] = await db
      .insert(examinationMarksAssignments)
      .values({
        schoolId: school.id,
        examinationId,
        subjectId: config.subjectId,
        evaluatorStaffId: evaluator.staffId,
        evaluatorSource: evaluator.source,
        teacherAssignmentId: evaluator.teacherAssignmentId,
        eligibleStudentCount: eligibleCount,
      })
      .returning()
    if (!assignment) {
      continue
    }
    await db.insert(examinationMarksSubmissions).values({
      schoolId: school.id,
      assignmentId: assignment.id,
      status: "not_started",
    })
  }
}

export async function listMarksProgress(school: ResolvedSchool, examinationId: string) {
  const db = getDb()
  const rows = await db
    .select({
      assignment: examinationMarksAssignments,
      submission: examinationMarksSubmissions,
      subjectName: subjects.name,
      teacherName: staffProfiles.displayName,
    })
    .from(examinationMarksAssignments)
    .innerJoin(
      examinationMarksSubmissions,
      eq(examinationMarksSubmissions.assignmentId, examinationMarksAssignments.id),
    )
    .innerJoin(subjects, eq(subjects.id, examinationMarksAssignments.subjectId))
    .innerJoin(staffProfiles, eq(staffProfiles.id, examinationMarksAssignments.evaluatorStaffId))
    .where(
      and(
        eq(examinationMarksAssignments.schoolId, school.id),
        eq(examinationMarksAssignments.examinationId, examinationId),
      ),
    )
    .orderBy(asc(subjects.name))
  const assignmentIds = rows.map((row) => row.assignment.id)
  const filledCounts =
    assignmentIds.length > 0
      ? await db
          .select({
            submissionId: examinationStudentSubjectResults.submissionId,
            total: count(),
          })
          .from(examinationStudentSubjectResults)
          .where(
            and(
              eq(examinationStudentSubjectResults.schoolId, school.id),
              inArray(examinationStudentSubjectResults.submissionId, rows.map((row) => row.submission.id)),
            ),
          )
          .groupBy(examinationStudentSubjectResults.submissionId)
      : []
  const filledBySubmission = new Map(filledCounts.map((row) => [row.submissionId, Number(row.total)]))
  return {
    items: rows.map((row) => ({
      assignmentId: row.assignment.id,
      submissionId: row.submission.id,
      subjectId: row.assignment.subjectId,
      subjectName: row.subjectName,
      teacherName: row.teacherName,
      eligibleStudents: row.assignment.eligibleStudentCount,
      enteredStudents: filledBySubmission.get(row.submission.id) ?? 0,
      status: row.submission.status,
    })),
  }
}

export async function assertEvaluatorAccess(school: ResolvedSchool, submissionId: string, staffId: string) {
  const context = await getSubmissionContext(school, submissionId)
  if (context.assignment.evaluatorStaffId !== staffId) {
    throw new ApiError(403, "FORBIDDEN", "You are not the evaluator for this subject.")
  }
  return context
}

function assertMarksEntryWindowOpen(examination: typeof examinations.$inferSelect) {
  if (examination.status !== "marks_entry_open") {
    throw new ApiError(409, "MARKS_CLOSED", "Marks entry is not open for this examination.")
  }
  const now = new Date()
  if (examination.marksEntryOpensAt && now < examination.marksEntryOpensAt) {
    throw new ApiError(409, "MARKS_WINDOW", "The marks entry window has not opened yet.")
  }
  if (examination.marksEntryClosesAt && now > examination.marksEntryClosesAt) {
    throw new ApiError(409, "MARKS_WINDOW", "The marks entry window has closed.")
  }
}

async function getSubmissionContext(school: ResolvedSchool, submissionId: string) {
  const db = getDb()
  const [row] = await db
    .select({
      submission: examinationMarksSubmissions,
      assignment: examinationMarksAssignments,
      examination: examinations,
      subject: subjects,
      config: examinationSubjectConfigs,
    })
    .from(examinationMarksSubmissions)
    .innerJoin(
      examinationMarksAssignments,
      eq(examinationMarksAssignments.id, examinationMarksSubmissions.assignmentId),
    )
    .innerJoin(examinations, eq(examinations.id, examinationMarksAssignments.examinationId))
    .innerJoin(subjects, eq(subjects.id, examinationMarksAssignments.subjectId))
    .innerJoin(
      examinationSubjectConfigs,
      and(
        eq(examinationSubjectConfigs.examinationId, examinations.id),
        eq(examinationSubjectConfigs.subjectId, examinationMarksAssignments.subjectId),
      ),
    )
    .where(
      and(eq(examinationMarksSubmissions.schoolId, school.id), eq(examinationMarksSubmissions.id, submissionId)),
    )
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The marks submission was not found.")
  }
  return row
}

export async function getMarksSubmissionDetail(school: ResolvedSchool, submissionId: string) {
  const context = await getSubmissionContext(school, submissionId)
  const db = getDb()
  const enrollments = await db
    .select({
      enrollment: studentEnrollments,
      studentName: students.displayName,
      studentNumber: students.studentNumber,
    })
    .from(studentEnrollments)
    .innerJoin(students, eq(students.id, studentEnrollments.studentId))
    .where(
      and(
        eq(studentEnrollments.schoolId, school.id),
        eq(studentEnrollments.academicYearId, context.examination.academicYearId),
        eq(studentEnrollments.gradeId, context.examination.gradeId),
        eq(studentEnrollments.sectionId, context.examination.sectionId),
        eq(studentEnrollments.status, "active"),
      ),
    )
    .orderBy(asc(studentEnrollments.rollNumber))
  const results = await db
    .select()
    .from(examinationStudentSubjectResults)
    .where(
      and(
        eq(examinationStudentSubjectResults.schoolId, school.id),
        eq(examinationStudentSubjectResults.submissionId, submissionId),
      ),
    )
  const resultByEnrollment = new Map(results.map((row) => [row.studentEnrollmentId, row]))
  return {
    submissionId,
    status: context.submission.status,
    subjectName: context.subject.name,
    maxMarks: context.config.maxMarks,
    components: [],
    students: enrollments.map((row) => {
      const result = resultByEnrollment.get(row.enrollment.id)
      return {
        enrollmentId: row.enrollment.id,
        studentName: row.studentName,
        studentNumber: row.studentNumber,
        rollNumber: row.enrollment.rollNumber,
        status: result?.status ?? "present",
        marksObtained: result?.marksObtained != null ? Number(result.marksObtained) : null,
        componentMarks: (result?.componentMarks as Record<string, number> | null) ?? null,
      }
    }),
  }
}

function validateMarksLine(
  line: MarksDraftSave["results"][number],
  maxMarks: number,
  eligible: Set<string>,
) {
  if (!eligible.has(line.studentEnrollmentId)) {
    throw new ApiError(400, "INVALID_STUDENT", "A student is not eligible for this examination.")
  }
  if (line.status === "present") {
    if (line.marksObtained == null) {
      throw new ApiError(400, "MARKS_REQUIRED", "Enter marks or set absent/exempt status for every student.")
    }
    if (line.marksObtained < 0 || line.marksObtained > maxMarks) {
      throw new ApiError(400, "INVALID_MARKS", `Marks must be between 0 and ${maxMarks}.`)
    }
  } else if (line.marksObtained != null) {
    throw new ApiError(400, "INVALID_MARKS", "Absent or exempt students must not have marks.")
  }
}

export async function saveMarksDraft(
  school: ResolvedSchool,
  actorAdminId: string,
  submissionId: string,
  body: MarksDraftSave,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const context = await getSubmissionContext(school, submissionId)
  if (["submitted", "approved", "locked"].includes(context.submission.status)) {
    throw new ApiError(409, "LOCKED", "Submitted marks cannot be edited without a correction workflow.")
  }
  const detail = await getMarksSubmissionDetail(school, submissionId)
  const eligible = new Set(detail.students.map((student) => student.enrollmentId))
  for (const line of body.results) {
    validateMarksLine(line, context.config.maxMarks, eligible)
  }
  const db = getDb()
  await db.transaction(async (tx) => {
    for (const line of body.results) {
      await tx
        .insert(examinationStudentSubjectResults)
        .values({
          schoolId: school.id,
          examinationId: context.examination.id,
          subjectId: context.assignment.subjectId,
          studentEnrollmentId: line.studentEnrollmentId,
          submissionId,
          status: line.status,
          marksObtained:
            line.status === "present" && line.marksObtained != null ? String(line.marksObtained) : null,
          componentMarks: line.componentMarks ?? null,
        })
        .onConflictDoUpdate({
          target: [
            examinationStudentSubjectResults.examinationId,
            examinationStudentSubjectResults.subjectId,
            examinationStudentSubjectResults.studentEnrollmentId,
          ],
          set: {
            status: line.status,
            marksObtained:
              line.status === "present" && line.marksObtained != null ? String(line.marksObtained) : null,
            componentMarks: line.componentMarks ?? null,
            updatedAt: new Date(),
          },
        })
    }
    await tx
      .update(examinationMarksSubmissions)
      .set({ status: "draft", updatedAt: new Date() })
      .where(eq(examinationMarksSubmissions.id, submissionId))
    await insertSchoolAudit(getDb(), {
      schoolId: school.id,
      actorAdminId,
      action: "examination.marks_draft_saved",
      entityType: "examination_marks_submission",
      entityId: submissionId,
      afterData: { lineCount: body.results.length },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
  })
  return getMarksSubmissionDetail(school, submissionId)
}

export async function submitMarks(
  school: ResolvedSchool,
  actorAdminId: string,
  submissionId: string,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const context = await getSubmissionContext(school, submissionId)
  const detail = await getMarksSubmissionDetail(school, submissionId)
  if (detail.students.length === 0) {
    throw new ApiError(400, "NO_STUDENTS", "No eligible students were found for this examination.")
  }
  for (const student of detail.students) {
    if (student.status === "present" && student.marksObtained == null) {
      throw new ApiError(400, "INCOMPLETE", "Every student must have marks or an absent/exempt status before submission.")
    }
  }
  const db = getDb()
  const snapshot = detail
  const nextRevision = context.submission.revisionNumber + 1
  await db.transaction(async (tx) => {
    await tx.insert(examinationMarksSubmissionRevisions).values({
      schoolId: school.id,
      submissionId,
      revisionNumber: nextRevision,
      snapshot,
      createdByAdminId: actorAdminId,
    })
    await tx
      .update(examinationMarksSubmissions)
      .set({
        status: "submitted",
        submittedByAdminId: actorAdminId,
        submittedAt: new Date(),
        revisionNumber: nextRevision,
        updatedAt: new Date(),
      })
      .where(eq(examinationMarksSubmissions.id, submissionId))
    await insertSchoolAudit(getDb(), {
      schoolId: school.id,
      actorAdminId,
      action: "examination.marks_submitted",
      entityType: "examination_marks_submission",
      entityId: submissionId,
      afterData: { revisionNumber: nextRevision },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
  })
  return getMarksSubmissionDetail(school, submissionId)
}

export async function saveMarksDraftForStaff(
  school: ResolvedSchool,
  staffId: string,
  submissionId: string,
  body: MarksDraftSave,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const context = await assertEvaluatorAccess(school, submissionId, staffId)
  assertMarksEntryWindowOpen(context.examination)
  if (["submitted", "approved", "locked"].includes(context.submission.status)) {
    throw new ApiError(409, "LOCKED", "Submitted marks cannot be edited until the school returns them for correction.")
  }
  const detail = await getMarksSubmissionDetail(school, submissionId)
  const eligible = new Set(detail.students.map((student) => student.enrollmentId))
  for (const line of body.results) {
    validateMarksLine(line, context.config.maxMarks, eligible)
  }
  const db = getDb()
  await db.transaction(async (tx) => {
    for (const line of body.results) {
      await tx
        .insert(examinationStudentSubjectResults)
        .values({
          schoolId: school.id,
          examinationId: context.examination.id,
          subjectId: context.assignment.subjectId,
          studentEnrollmentId: line.studentEnrollmentId,
          submissionId,
          status: line.status,
          marksObtained:
            line.status === "present" && line.marksObtained != null ? String(line.marksObtained) : null,
          componentMarks: line.componentMarks ?? null,
        })
        .onConflictDoUpdate({
          target: [
            examinationStudentSubjectResults.examinationId,
            examinationStudentSubjectResults.subjectId,
            examinationStudentSubjectResults.studentEnrollmentId,
          ],
          set: {
            status: line.status,
            marksObtained:
              line.status === "present" && line.marksObtained != null ? String(line.marksObtained) : null,
            componentMarks: line.componentMarks ?? null,
            updatedAt: new Date(),
          },
        })
    }
    await tx
      .update(examinationMarksSubmissions)
      .set({ status: "draft", updatedAt: new Date() })
      .where(eq(examinationMarksSubmissions.id, submissionId))
    await insertSchoolAudit(getDb(), {
      schoolId: school.id,
      actorAdminId: null,
      action: "examination.marks_draft_saved",
      entityType: "examination_marks_submission",
      entityId: submissionId,
      afterData: { lineCount: body.results.length, actorStaffId: staffId },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
  })
  return getMarksSubmissionDetail(school, submissionId)
}

export async function submitMarksForStaff(
  school: ResolvedSchool,
  staffId: string,
  submissionId: string,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const context = await assertEvaluatorAccess(school, submissionId, staffId)
  assertMarksEntryWindowOpen(context.examination)
  if (!["draft", "not_started", "correction_required"].includes(context.submission.status)) {
    throw new ApiError(409, "INVALID_STATE", "Only draft marks can be submitted.")
  }
  const detail = await getMarksSubmissionDetail(school, submissionId)
  if (detail.students.length === 0) {
    throw new ApiError(400, "NO_STUDENTS", "No eligible students were found for this examination.")
  }
  for (const student of detail.students) {
    if (student.status === "present" && student.marksObtained == null) {
      throw new ApiError(400, "INCOMPLETE", "Every student must have marks or an absent/exempt status before submission.")
    }
  }
  const db = getDb()
  const snapshot = detail
  const nextRevision = context.submission.revisionNumber + 1
  await db.transaction(async (tx) => {
    await tx.insert(examinationMarksSubmissionRevisions).values({
      schoolId: school.id,
      submissionId,
      revisionNumber: nextRevision,
      snapshot,
      createdByStaffId: staffId,
    })
    await tx
      .update(examinationMarksSubmissions)
      .set({
        status: "submitted",
        submittedByStaffId: staffId,
        submittedByAdminId: null,
        submittedAt: new Date(),
        revisionNumber: nextRevision,
        updatedAt: new Date(),
      })
      .where(eq(examinationMarksSubmissions.id, submissionId))
    await insertSchoolAudit(getDb(), {
      schoolId: school.id,
      actorAdminId: null,
      action: "examination.marks_submitted",
      entityType: "examination_marks_submission",
      entityId: submissionId,
      afterData: { revisionNumber: nextRevision, actorStaffId: staffId },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
    })
  })
  await notifyExaminationMarksSubmitted(school, submissionId, nextRevision)
  return getMarksSubmissionDetail(school, submissionId)
}

export async function approveMarksSubmission(
  school: ResolvedSchool,
  actorAdminId: string,
  submissionId: string,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const db = getDb()
  const [row] = await db
    .update(examinationMarksSubmissions)
    .set({
      status: "approved",
      approvedByAdminId: actorAdminId,
      approvedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(examinationMarksSubmissions.schoolId, school.id),
        eq(examinationMarksSubmissions.id, submissionId),
        eq(examinationMarksSubmissions.status, "submitted"),
      ),
    )
    .returning()
  if (!row) {
    throw new ApiError(409, "INVALID_STATE", "Only submitted marks can be approved.")
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId,
    action: "examination.marks_approved",
    entityType: "examination_marks_submission",
    entityId: submissionId,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return getMarksSubmissionDetail(school, submissionId)
}

export async function returnMarksForCorrection(
  school: ResolvedSchool,
  actorAdminId: string,
  submissionId: string,
  reason: string,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const db = getDb()
  const [row] = await db
    .update(examinationMarksSubmissions)
    .set({
      status: "correction_required",
      returnReason: reason,
      returnedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(
      and(eq(examinationMarksSubmissions.schoolId, school.id), eq(examinationMarksSubmissions.id, submissionId)),
    )
    .returning()
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The marks submission was not found.")
  }
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId,
    action: "examination.marks_returned",
    entityType: "examination_marks_submission",
    entityId: submissionId,
    afterData: { reason },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return getMarksSubmissionDetail(school, submissionId)
}

export async function adminCorrectMark(
  school: ResolvedSchool,
  actorAdminId: string,
  submissionId: string,
  body: AdminMarksCorrection,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const context = await getSubmissionContext(school, submissionId)
  validateMarksLine(
    {
      studentEnrollmentId: body.studentEnrollmentId,
      status: body.status,
      marksObtained: body.marksObtained ?? null,
    },
    context.config.maxMarks,
    new Set([body.studentEnrollmentId]),
  )
  const db = getDb()
  const [before] = await db
    .select()
    .from(examinationStudentSubjectResults)
    .where(
      and(
        eq(examinationStudentSubjectResults.schoolId, school.id),
        eq(examinationStudentSubjectResults.submissionId, submissionId),
        eq(examinationStudentSubjectResults.studentEnrollmentId, body.studentEnrollmentId),
      ),
    )
    .limit(1)
  await db
    .insert(examinationStudentSubjectResults)
    .values({
      schoolId: school.id,
      examinationId: context.examination.id,
      subjectId: context.assignment.subjectId,
      studentEnrollmentId: body.studentEnrollmentId,
      submissionId,
      status: body.status,
      marksObtained:
        body.status === "present" && body.marksObtained != null ? String(body.marksObtained) : null,
    })
    .onConflictDoUpdate({
      target: [
        examinationStudentSubjectResults.examinationId,
        examinationStudentSubjectResults.subjectId,
        examinationStudentSubjectResults.studentEnrollmentId,
      ],
      set: {
        status: body.status,
        marksObtained:
          body.status === "present" && body.marksObtained != null ? String(body.marksObtained) : null,
        updatedAt: new Date(),
      },
    })
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId,
    action: "examination.marks_admin_corrected",
    entityType: "examination_marks_submission",
    entityId: submissionId,
    beforeData: before ?? null,
    afterData: body,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return getMarksSubmissionDetail(school, submissionId)
}