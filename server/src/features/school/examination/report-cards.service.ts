import { and, desc, eq } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  academicYears,
  examStructureEntries,
  examinationPublications,
  examinations,
  grades,
  reportCardDisplaySettings,
  schools,
  sections,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import type { ReportCardSettingsUpdate } from "./examination.schemas"

type StudentSnapshot = {
  enrollmentId: string
  studentId: string
  studentName: string
  studentNumber: string
  rollNumber: string
  subjects: Array<{
    subjectId: string
    subjectName: string
    maxMarks: number
    obtained: number
    percentage: number
    grade: string | null
    status: string
  }>
  totalMax: number
  totalObtained: number
  percentage: number
  grade: string | null
  resultStatus: string
}

async function latestPublication(schoolId: string, examinationId: string) {
  const [row] = await getDb()
    .select()
    .from(examinationPublications)
    .where(
      and(
        eq(examinationPublications.schoolId, schoolId),
        eq(examinationPublications.examinationId, examinationId),
        eq(examinationPublications.status, "published"),
      ),
    )
    .orderBy(desc(examinationPublications.versionNumber))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_PUBLISHED", "Published results were not found for this examination.")
  }
  return row
}

export async function getReportCardSettings(school: ResolvedSchool) {
  const db = getDb()
  const [row] = await db
    .select()
    .from(reportCardDisplaySettings)
    .where(eq(reportCardDisplaySettings.schoolId, school.id))
    .limit(1)
  if (!row) {
    return {
      showLogo: true,
      showAddress: true,
      showClassTeacherRemarks: false,
      showPrincipalRemarks: false,
      showGrade: true,
      showPercentage: true,
      showRank: false,
    }
  }
  return {
    showLogo: row.showLogo,
    showAddress: row.showAddress,
    showClassTeacherRemarks: row.showClassTeacherRemarks,
    showPrincipalRemarks: row.showPrincipalRemarks,
    showGrade: row.showGrade,
    showPercentage: row.showPercentage,
    showRank: row.showRank,
  }
}

export async function updateReportCardSettings(
  school: ResolvedSchool,
  actorId: string,
  body: ReportCardSettingsUpdate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const db = getDb()
  const [row] = await db
    .insert(reportCardDisplaySettings)
    .values({ schoolId: school.id, ...body })
    .onConflictDoUpdate({
      target: reportCardDisplaySettings.schoolId,
      set: { ...body, updatedAt: new Date() },
    })
    .returning()
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "examination.report_card_settings_updated",
    entityType: "report_card_display_settings",
    entityId: school.id,
    afterData: row,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return getReportCardSettings(school)
}

export async function getStudentReportCard(
  school: ResolvedSchool,
  examinationId: string,
  studentEnrollmentId: string,
) {
  const db = getDb()
  const [exam] = await db
    .select({
      examination: examinations,
      yearName: academicYears.name,
      gradeName: grades.name,
      sectionName: sections.name,
      structureName: examStructureEntries.name,
    })
    .from(examinations)
    .innerJoin(academicYears, eq(academicYears.id, examinations.academicYearId))
    .innerJoin(grades, eq(grades.id, examinations.gradeId))
    .innerJoin(sections, eq(sections.id, examinations.sectionId))
    .innerJoin(examStructureEntries, eq(examStructureEntries.id, examinations.structureEntryId))
    .where(and(eq(examinations.schoolId, school.id), eq(examinations.id, examinationId)))
    .limit(1)
  if (!exam) {
    throw new ApiError(404, "NOT_FOUND", "The examination was not found.")
  }
  const publication = await latestPublication(school.id, examinationId)
  const students = publication.resultsSnapshot as StudentSnapshot[]
  const student = students.find((item) => item.enrollmentId === studentEnrollmentId)
  if (!student) {
    throw new ApiError(404, "NOT_FOUND", "No published report card was found for this student.")
  }
  const [schoolRow] = await db.select().from(schools).where(eq(schools.id, school.id)).limit(1)
  const settings = await getReportCardSettings(school)
  return {
    school: {
      name: schoolRow?.name ?? school.name,
      addressLine1: schoolRow?.addressLine1 ?? null,
      city: schoolRow?.city ?? null,
      state: schoolRow?.state ?? null,
      phone: schoolRow?.phone ?? null,
      email: schoolRow?.email ?? null,
    },
    settings,
    academicYearName: exam.yearName,
    gradeName: exam.gradeName,
    sectionName: exam.sectionName,
    examinationName: exam.structureName,
    publishedAt: publication.publishedAt.toISOString(),
    student,
  }
}

export async function listClassResults(
  school: ResolvedSchool,
  examinationId: string,
  query: { q?: string; page: number; pageSize: number },
) {
  const publication = await latestPublication(school.id, examinationId)
  let students = publication.resultsSnapshot as StudentSnapshot[]
  if (query.q) {
    const needle = query.q.toLowerCase()
    students = students.filter(
      (student) =>
        student.studentName.toLowerCase().includes(needle) ||
        student.rollNumber.toLowerCase().includes(needle) ||
        student.studentNumber.toLowerCase().includes(needle),
    )
  }
  const total = students.length
  const offset = (query.page - 1) * query.pageSize
  const pageItems = students.slice(offset, offset + query.pageSize)
  const passed = students.filter((student) => student.resultStatus === "pass").length
  const failed = students.filter((student) => student.resultStatus === "fail").length
  const percentages = students.map((student) => student.percentage)
  const average = percentages.length ? percentages.reduce((sum, value) => sum + value, 0) / percentages.length : 0
  const highest = percentages.length ? Math.max(...percentages) : 0
  return {
    total,
    page: query.page,
    pageSize: query.pageSize,
    summary: {
      totalStudents: students.length,
      passed,
      failed,
      averagePercentage: average,
      highestPercentage: highest,
    },
    items: pageItems,
  }
}