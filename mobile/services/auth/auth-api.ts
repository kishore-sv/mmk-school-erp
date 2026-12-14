import { isValidSchoolCodeFormat, normalizeSchoolCodeInput } from "../../lib/normalize-school-code"
import type { MobileSession, PortalRole, PortalUser, PublicSchool } from "../../types/portal"
import { mobileApi } from "../api/client"
import { saveSchoolBrand } from "./school-brand-cache"
import { refreshPortalSession } from "./refresh-session"

export async function lookupSchool(schoolCode: string): Promise<PublicSchool> {
  const code = normalizeSchoolCodeInput(schoolCode)
  if (!code) {
    throw new Error("School code is required.")
  }
  if (!isValidSchoolCodeFormat(code)) {
    throw new Error("Enter a valid school code (example: bharath-school).")
  }
  let result: { school?: PublicSchool }
  try {
    result = await mobileApi<{ school: PublicSchool }>(`/v1/mobile/schools/${encodeURIComponent(code)}`)
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new Error(
        "School lookup timed out. Check that the API is running, ngrok forwards to port 4000, and restart Expo after changing .env.",
      )
    }
    if (error instanceof Error && /network request failed/i.test(error.message)) {
      throw new Error(
        "Cannot reach the API. On a physical device, set EXPO_PUBLIC_API_BASE_URL in mobile/.env to your ngrok URL and run `npx expo start -c`.",
      )
    }
    throw error
  }
  const school = result.school
  if (!school?.schoolCode?.trim()) {
    throw new Error(
      "Unexpected response from the school server. Check EXPO_PUBLIC_API_BASE_URL and that ngrok points to port 4000.",
    )
  }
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

export async function changePortalPassword(
  schoolCode: string,
  accessToken: string,
  input: { currentPassword?: string; newPassword: string; confirmPassword?: string },
): Promise<{ user: PortalUser; session: MobileSession }> {
  return mobileApi("/v1/mobile/portal/auth/change-password", {
    method: "POST",
    schoolCode,
    accessToken,
    body: JSON.stringify(input),
  })
}

export async function forgotTeacherPassword(schoolCode: string, email: string): Promise<{ message: string }> {
  return mobileApi("/v1/mobile/portal/auth/teacher/forgot-password", {
    method: "POST",
    body: JSON.stringify({ schoolCode: schoolCode.trim().toLowerCase(), email }),
  })
}

export async function verifyTeacherResetOtp(
  schoolCode: string,
  email: string,
  otp: string,
): Promise<{ resetToken: string }> {
  return mobileApi("/v1/mobile/portal/auth/teacher/verify-reset-otp", {
    method: "POST",
    body: JSON.stringify({ schoolCode: schoolCode.trim().toLowerCase(), email, otp }),
  })
}

export async function resetTeacherPassword(input: {
  schoolCode: string
  resetToken: string
  newPassword: string
  confirmPassword: string
}): Promise<{ user: PortalUser; session: MobileSession }> {
  return mobileApi("/v1/mobile/portal/auth/teacher/reset-password", {
    method: "POST",
    body: JSON.stringify({
      schoolCode: input.schoolCode.trim().toLowerCase(),
      resetToken: input.resetToken,
      newPassword: input.newPassword,
      confirmPassword: input.confirmPassword,
    }),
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