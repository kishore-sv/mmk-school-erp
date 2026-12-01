import { mobileApi } from "../api/client"
import type { PortalProfilePayload } from "../../types/portal"

export async function fetchPortalProfile(schoolCode: string, accessToken: string) {
  return mobileApi<{ profile: PortalProfilePayload }>("/v1/mobile/portal/profile", {
    schoolCode,
    accessToken,
  })
}