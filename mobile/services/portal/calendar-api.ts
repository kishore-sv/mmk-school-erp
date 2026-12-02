import { mobileApi } from "../api/client"
import type { PortalCalendarEntry } from "../../types/portal"

export async function fetchPortalCalendarMonth(
  schoolCode: string,
  accessToken: string,
  year: number,
  month: number,
) {
  const qs = new URLSearchParams({ year: String(year), month: String(month) })
  return mobileApi<{ entries: PortalCalendarEntry[] }>(`/v1/mobile/portal/calendar/month?${qs}`, {
    schoolCode,
    accessToken,
  })
}