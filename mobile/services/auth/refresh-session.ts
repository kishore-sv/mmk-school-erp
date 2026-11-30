import { getApiBaseUrl, MOBILE_CLIENT } from "../../config/env"
import type { MobileSession, PortalUser } from "../../types/portal"
import type { ApiFailure } from "../api/api-error"

export async function refreshPortalSession(
  schoolCode: string,
  refreshToken: string,
): Promise<{ user: PortalUser; session: MobileSession }> {
  const headers = new Headers()
  headers.set("x-mmk-client", MOBILE_CLIENT)
  headers.set("accept", "application/json")
  headers.set("content-type", "application/json")

  const baseUrl = getApiBaseUrl()
  const url = `${baseUrl}/v1/mobile/portal/auth/refresh`
  if (baseUrl.includes("ngrok")) {
    headers.set("ngrok-skip-browser-warning", "true")
  }

  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({ schoolCode: schoolCode.trim().toLowerCase(), refreshToken }),
  })

  const body = (await response.json().catch(() => null)) as {
    user?: PortalUser
    session?: MobileSession
    error?: { message?: string; code?: string }
    message?: string
  } | null

  if (!response.ok) {
    const message = body?.error?.message?.trim() || body?.message?.trim() || "The request could not be completed."
    const error = new Error(message) as ApiFailure
    error.status = response.status
    error.code = body?.error?.code
    throw error
  }

  if (!body?.user || !body.session) {
    const error = new Error("The request could not be completed.") as ApiFailure
    error.status = response.status
    throw error
  }

  return { user: body.user, session: body.session }
}