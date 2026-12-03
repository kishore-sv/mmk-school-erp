import { mobileApi } from "../api/client"
import { normalizePortalTimetableWeek } from "../../lib/normalize-portal-payloads"
import type { PortalTimetableWeek } from "../../types/portal"

export async function fetchPortalTimetableWeek(schoolCode: string, accessToken: string, from: string) {
  const query = new URLSearchParams({ from })
  const payload = await mobileApi<PortalTimetableWeek>(`/v1/mobile/portal/timetable/week?${query.toString()}`, {
    schoolCode,
    accessToken,
  })
  return normalizePortalTimetableWeek(payload)
}