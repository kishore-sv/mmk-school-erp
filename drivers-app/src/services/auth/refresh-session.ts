import { getApiBaseUrl, DRIVER_MOBILE_CLIENT } from "@/config/env"
import type { ApiFailure } from "@/services/api/api-error"
import type { StoredDriverSession } from "@/services/auth/session-store"

export async function refreshDriverSession(
  schoolCode: string,
  refreshToken: string,
): Promise<Pick<StoredDriverSession, "accessToken" | "refreshToken" | "absoluteExpiresAt">> {
  const headers = new Headers()
  headers.set("x-mmk-client", DRIVER_MOBILE_CLIENT)
  headers.set("accept", "application/json")
  headers.set("content-type", "application/json")
  headers.set("x-mmk-school-code", schoolCode.trim().toLowerCase())

  const baseUrl = getApiBaseUrl()
  if (baseUrl.includes("ngrok")) {
    headers.set("ngrok-skip-browser-warning", "true")
  }

  const response = await fetch(`${baseUrl}/v1/mobile/driver/auth/refresh`, {
    method: "POST",
    headers,
    body: JSON.stringify({ refreshToken }),
    signal: AbortSignal.timeout(25_000),
  })

  const body = (await response.json().catch(() => null)) as {
    session?: { accessToken: string; refreshToken: string; absoluteExpiresAt: string }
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

  if (!body?.session) {
    throw new Error("The server did not return a session.")
  }

  return body.session
}