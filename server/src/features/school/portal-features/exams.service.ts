import { and, eq } from "drizzle-orm"

import { getDb } from "../../../db"
import { examinations } from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import * as publications from "../examination/publications.service"
import * as reportCards from "../examination/report-cards.service"

import type { PortalFeaturesUser } from "./service"
import { contextStudentId, studentPlacement } from "./service"

type PortalSessionSlice = { selectedStudentId: string | null }

async function assertExamInActiveYear(schoolId: string, examinationId: string, academicYearId: string) {
  const [exam] = await getDb()
    .select({ id: examinations.id, academicYearId: examinations.academicYearId, status: examinations.status })
    .from(examinations)
    .where(and(eq(examinations.schoolId, schoolId), eq(examinations.id, examinationId)))
    .limit(1)
  if (!exam) {
    throw new ApiError(404, "NOT_FOUND", "The examination was not found.")
  }
  if (exam.academicYearId !== academicYearId) {
    throw new ApiError(404, "NOT_FOUND", "Results from other academic years are not available here.")
  }
  if (exam.status !== "published") {
    throw new ApiError(404, "NOT_PUBLISHED", "These results have not been published yet.")
  }
}

export async function portalStudentExamResults(
  school: ResolvedSchool,
  user: PortalFeaturesUser,
  session: PortalSessionSlice,
) {
  if (user.role === "teacher") {
    throw new ApiError(400, "VALIDATION_ERROR", "This view is not available for your role.")
  }

  const studentId = contextStudentId(user, session)
  const placement = await studentPlacement(school.id, studentId)
  if (!placement.enrollmentId || !placement.gradeId || !placement.sectionId) {
    throw new ApiError(404, "NO_ENROLLMENT", "This student is not enrolled in a class for the active year.")
  }

  const published = await publications.listPublishedExaminations(school, {
    academicYearId: placement.academicYear.id,
    gradeId: placement.gradeId,
    sectionId: placement.sectionId,
  })

  const seen = new Set<string>()
  const unique = published.items.filter((item) => {
    if (seen.has(item.examinationId)) {
      return false
    }
    seen.add(item.examinationId)
    return true
  })

  const items: Array<{
    examinationId: string
    examinationName: string
    publishedAt: string
    percentage: number
    grade: string | null
    resultStatus: string
  }> = []

  for (const exam of unique) {
    try {
      const card = await reportCards.getStudentReportCard(school, exam.examinationId, placement.enrollmentId)
      items.push({
        examinationId: exam.examinationId,
        examinationName: card.examinationName,
        publishedAt: card.publishedAt,
        percentage: card.student.percentage,
        grade: card.student.grade,
        resultStatus: card.student.resultStatus,
      })
    } catch (error) {
      if (error instanceof ApiError && (error.code === "NOT_FOUND" || error.code === "NOT_PUBLISHED")) {
        continue
      }
      throw error
    }
  }

  return {
    academicYearName: placement.academicYear.name,
    contextLabel:
      user.role === "parent"
        ? `${placement.displayName}${placement.classLabel ? ` · ${placement.classLabel} ${placement.sectionLabel ?? ""}`.trim() : ""}`
        : null,
    student: {
      displayName: placement.displayName,
      rollNumber: placement.rollNumber,
      classLabel: placement.classLabel,
      sectionLabel: placement.sectionLabel,
    },
    items,
  }
}

export async function portalStudentExamReportCard(
  school: ResolvedSchool,
  user: PortalFeaturesUser,
  session: PortalSessionSlice,
  examinationId: string,
) {
  if (user.role === "teacher") {
    throw new ApiError(400, "VALIDATION_ERROR", "This view is not available for your role.")
  }

  const studentId = contextStudentId(user, session)
  const placement = await studentPlacement(school.id, studentId)
  if (!placement.enrollmentId) {
    throw new ApiError(404, "NO_ENROLLMENT", "This student is not enrolled in a class for the active year.")
  }

  await assertExamInActiveYear(school.id, examinationId, placement.academicYear.id)

  const report = await reportCards.getStudentReportCard(school, examinationId, placement.enrollmentId)

  const { school: _school, settings: _settings, ...rest } = report
  return rest
}