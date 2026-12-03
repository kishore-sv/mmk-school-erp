import { mobileApi } from "../api/client"
import { normalizePortalDashboard } from "../../lib/normalize-portal-payloads"
import type { PortalDashboardPayload } from "../../types/portal"

export async function fetchPortalDashboard(schoolCode: string, accessToken: string) {
  const payload = await mobileApi<{ dashboard: PortalDashboardPayload | null }>("/v1/mobile/portal/dashboard", {
    schoolCode,
    accessToken,
  })
  if (!payload.dashboard) {
    throw new Error("Dashboard could not be loaded.")
  }
  return { dashboard: normalizePortalDashboard(payload.dashboard) }
}