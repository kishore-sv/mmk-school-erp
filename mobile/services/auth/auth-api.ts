import type { MobileSession, PortalRole, PortalUser, PublicSchool } from "../../types/portal"
import { mobileApi } from "../api/client"
import { saveSchoolBrand } from "./school-brand-cache"
import { refreshPortalSession } from "./refresh-session"

export async function lookupSchool(schoolCode: string): Promise<PublicSchool> {
  const code = schoolCode.trim().toLowerCase()
  const result = await mobileApi<{ school: PublicSchool }>(`/v1/mobile/schools/${encodeURIComponent(code)}`)
  const school = result.school
  await saveSchoolBrand(school)
  return school
}

export async function loginPortal(input: {
  schoolCode: string
  role: PortalRole
  username: string
  password: string
}): Promise<{ user: PortalUser; session: MobileSession }> {
  return mobileApi("/v1/mobile/portal/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  })
}

export async function refreshPortal(schoolCode: string, refreshToken: string): Promise<{ user: PortalUser; session: MobileSession }> {
  return refreshPortalSession(schoolCode, refreshToken)
}

export async function logoutPortal(schoolCode: string, refreshToken: string): Promise<void> {
  await mobileApi("/v1/mobile/portal/auth/logout", {
    method: "POST",
    body: JSON.stringify({ schoolCode: schoolCode.trim().toLowerCase(), refreshToken }),
  })
}

export async function fetchMe(schoolCode: string, accessToken: string): Promise<PortalUser> {
  const result = await mobileApi<{ user: PortalUser }>("/v1/mobile/portal/auth/me", {
    schoolCode,
    accessToken,
  })
  return result.user
}

export async function selectChild(
  schoolCode: string,
  accessToken: string,
  studentId: string,
): Promise<{ user: PortalUser; session: MobileSession }> {
  return mobileApi("/v1/mobile/portal/auth/select-child", {
    method: "POST",
    schoolCode,
    accessToken,
    body: JSON.stringify({ schoolCode: schoolCode.trim().toLowerCase(), studentId }),
  })
}

export async function requestPaymentHandoff(
  schoolCode: string,
  accessToken: string,
): Promise<{ url: string; expiresAt: string }> {
  return mobileApi("/v1/mobile/portal/auth/payment-handoff", {
    method: "POST",
    schoolCode,
    accessToken,
  })
}