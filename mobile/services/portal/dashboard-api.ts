import { mobileApi } from "../api/client"
import type { PortalDashboardPayload } from "../../types/portal"

export async function fetchPortalDashboard(schoolCode: string, accessToken: string) {
  return mobileApi<{ dashboard: PortalDashboardPayload }>("/v1/mobile/portal/dashboard", {
    schoolCode,
    accessToken,
  })
}