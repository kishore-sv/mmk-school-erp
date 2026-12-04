import { normalizePortalExamReportCard, normalizePortalExamResultsList } from "../../lib/normalize-portal-payloads"
import type { PortalExamReportCard, PortalExamResultsList } from "../../types/exams"
import { mobileApi } from "../api/client"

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