import { normalizePortalExamReportCard, normalizePortalExamResultsList } from "../../lib/normalize-portal-payloads"
import type { PortalExamReportCard, PortalExamResultsList } from "../../types/exams"
import { mobileApi, mobileApiArrayBuffer } from "../api/client"

export async function fetchPortalExamResults(schoolCode: string, accessToken: string) {
  const payload = await mobileApi<PortalExamResultsList>("/v1/mobile/portal/exams/results", {
    schoolCode,
    accessToken,
  })
  return normalizePortalExamResultsList(payload)
}

export async function fetchPortalExamReportCard(
  schoolCode: string,
  accessToken: string,
  examinationId: string,
) {
  const qs = new URLSearchParams({ examinationId })
  const payload = await mobileApi<PortalExamReportCard>(`/v1/mobile/portal/exams/report-card?${qs}`, {
    schoolCode,
    accessToken,
  })
  return normalizePortalExamReportCard(payload)
}

export async function fetchPortalExamTimetables(schoolCode: string, accessToken: string) {
  return mobileApi<{
    items: Array<{ examinationId: string; examinationName: string; publishedAt: string; versionNumber: number }>
  }>("/v1/mobile/portal/exams/timetables", { schoolCode, accessToken })
}

export async function fetchPortalExamTimetable(
  schoolCode: string,
  accessToken: string,
  examinationId: string,
) {
  const qs = new URLSearchParams({ examinationId })
  return mobileApi<{
    rows: Array<{
      subjectName: string
      examDate: string | null
      examStartTime: string | null
      examEndTime: string | null
      roomName: string | null
    }>
    publishedAt: string
    versionNumber: number
  }>(`/v1/mobile/portal/exams/timetable?${qs}`, { schoolCode, accessToken })
}

export async function fetchPortalExamHallTickets(schoolCode: string, accessToken: string) {
  return mobileApi<{
    items: Array<{ examinationId: string; examinationName: string; publishedAt: string }>
  }>("/v1/mobile/portal/exams/hall-tickets", { schoolCode, accessToken })
}

export async function fetchPortalExamPdfBytes(
  schoolCode: string,
  accessToken: string,
  path: "timetable" | "hall-ticket",
  examinationId: string,
): Promise<ArrayBuffer> {
  const qs = new URLSearchParams({ examinationId })
  const segment = path === "timetable" ? "timetable/pdf" : "hall-ticket/pdf"
  return mobileApiArrayBuffer(`/v1/mobile/portal/exams/${segment}?${qs}`, { schoolCode, accessToken })
}