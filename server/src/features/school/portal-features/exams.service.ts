import { and, eq } from "drizzle-orm"

import { getDb } from "../../../db"
import { examinations } from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import * as hallTickets from "../examination/hall-tickets.service"
import * as publications from "../examination/publications.service"
import * as reportCards from "../examination/report-cards.service"
import * as timetable from "../examination/timetable.service"
import { formatTime12h } from "../../../lib/format-time-12h"
import { computeDurationLabel } from "../examination/timetable-validation"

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

async function placementForExams(school: ResolvedSchool, user: PortalFeaturesUser, session: PortalSessionSlice) {
  if (user.role === "teacher") {
    throw new ApiError(400, "VALIDATION_ERROR", "This view is not available for your role.")
  }
  const studentId = contextStudentId(user, session)
  const placement = await studentPlacement(school.id, studentId)
  if (!placement.enrollmentId || !placement.gradeId || !placement.sectionId) {
    throw new ApiError(404, "NO_ENROLLMENT", "This student is not enrolled in a class for the active year.")
  }
  return { studentId, placement }
}

export async function portalExamTimetableList(
  school: ResolvedSchool,
  user: PortalFeaturesUser,
  session: PortalSessionSlice,
) {
  const { placement } = await placementForExams(school, user, session)
  const list = await timetable.listPortalTimetables(
    school,
    placement.academicYear.id,
    placement.gradeId,
    placement.sectionId,
  )
  return {
    academicYearName: placement.academicYear.name,
    contextLabel:
      user.role === "parent"
        ? `${placement.displayName}${placement.classLabel ? ` · ${placement.classLabel} ${placement.sectionLabel ?? ""}`.trim() : ""}`
        : null,
    items: list.items,
  }
}

export async function portalExamTimetableDetail(
  school: ResolvedSchool,
  user: PortalFeaturesUser,
  session: PortalSessionSlice,
  examinationId: string,
) {
  const { placement } = await placementForExams(school, user, session)
  const published = await timetable.getPublishedTimetableForScope(school.id, examinationId)
  if (!published) {
    throw new ApiError(404, "NOT_PUBLISHED", "This timetable has not been published yet.")
  }
  return {
    examinationId,
    versionNumber: published.meta.versionNumber,
    publishedAt: published.meta.publishedAt,
    generalInstructions: published.meta.generalInstructions,
    rows: published.rows.map((row) => ({
      subjectName: row.subjectName,
      examDate: row.examDate,
      examStartTime: row.examStartTime ? formatTime12h(row.examStartTime) : null,
      examEndTime: row.examEndTime ? formatTime12h(row.examEndTime) : null,
      durationLabel: computeDurationLabel(row.examStartTime, row.examEndTime),
      roomName: row.roomName,
      scheduleInstructions: row.scheduleInstructions,
    })),
    student: {
      displayName: placement.displayName,
      classLabel: placement.classLabel,
      sectionLabel: placement.sectionLabel,
    },
  }
}

export async function portalExamTimetablePdf(
  school: ResolvedSchool,
  user: PortalFeaturesUser,
  session: PortalSessionSlice,
  examinationId: string,
) {
  await placementForExams(school, user, session)
  return timetable.renderTimetablePdf(school, examinationId)
}

export async function portalExamHallTicketList(
  school: ResolvedSchool,
  user: PortalFeaturesUser,
  session: PortalSessionSlice,
) {
  const { placement } = await placementForExams(school, user, session)
  const list = await hallTickets.listPortalHallTickets(
    school,
    placement.academicYear.id,
    placement.gradeId,
    placement.sectionId,
    placement.enrollmentId,
  )
  return {
    academicYearName: placement.academicYear.name,
    contextLabel:
      user.role === "parent"
        ? `${placement.displayName}${placement.classLabel ? ` · ${placement.classLabel} ${placement.sectionLabel ?? ""}`.trim() : ""}`
        : null,
    items: list.items,
  }
}

export async function portalExamHallTicketPdf(
  school: ResolvedSchool,
  user: PortalFeaturesUser,
  session: PortalSessionSlice,
  examinationId: string,
) {
  const { placement } = await placementForExams(school, user, session)
  return hallTickets.portalHallTicketPdf(school, examinationId, placement.enrollmentId)
}