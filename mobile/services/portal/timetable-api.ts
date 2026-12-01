import { mobileApi } from "../api/client"
import type { PortalTimetableWeek } from "../../types/portal"

export async function fetchPortalTimetableWeek(schoolCode: string, accessToken: string, from: string) {
  const query = new URLSearchParams({ from })
  return mobileApi<PortalTimetableWeek>(`/v1/mobile/portal/timetable/week?${query.toString()}`, {
    schoolCode,
    accessToken,
  })
}