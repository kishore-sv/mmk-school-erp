import { getApiBaseUrl, DRIVER_MOBILE_CLIENT } from "@/config/env"
import { refreshDriverSession } from "@/services/auth/refresh-session"
import { readDriverSession, saveDriverSession } from "@/services/auth/session-store"
import type { ApiFailure } from "@/services/api/api-error"

let accessToken: string | null = null
let schoolCode: string | null = null

const AUTH_SKIP_REFRESH = ["/v1/mobile/driver/auth/login", "/v1/mobile/driver/auth/refresh"] as const

let refreshInFlight: Promise<boolean> | null = null

export function setDriverApiSession(token: string | null, code: string | null) {
  accessToken = token
  schoolCode = code ? code.trim().toLowerCase() : null
}

function pathSkipsRefresh(path: string): boolean {
  const normalized = path.startsWith("/") ? path : `/${path}`
  return AUTH_SKIP_REFRESH.some((prefix) => normalized.startsWith(prefix))
}

async function refreshSessionFromStore(): Promise<boolean> {
  if (refreshInFlight) {
    return refreshInFlight
  }
  refreshInFlight = (async () => {
    try {
      const stored = await readDriverSession()
      if (!stored?.refreshToken || !stored.schoolCode) {
        return false
      }
      const session = await refreshDriverSession(stored.schoolCode, stored.refreshToken)
      await saveDriverSession({ ...stored, ...session })
      setDriverApiSession(session.accessToken, stored.schoolCode)
      return true
    } catch {
      return false
    } finally {
      refreshInFlight = null
    }
  })()
  return refreshInFlight
}

export async function driverApi<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers)
  headers.set("x-mmk-client", DRIVER_MOBILE_CLIENT)
  headers.set("accept", "application/json")
  if (schoolCode) {
    headers.set("x-mmk-school-code", schoolCode)
  }
  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`)
  }
  if (!headers.has("Content-Type") && init?.body) {
    headers.set("Content-Type", "application/json")
  }

  const baseUrl = getApiBaseUrl()
  const url = `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`
  if (baseUrl.includes("ngrok")) {
    headers.set("ngrok-skip-browser-warning", "true")
  }

  const doFetch = () =>
    fetch(url, {
      ...init,
      headers,
      signal: init?.signal ?? AbortSignal.timeout(25_000),
    })

  let response = await doFetch()

  if (response.status === 401 && !pathSkipsRefresh(path)) {
    const refreshed = await refreshSessionFromStore()
    if (refreshed && accessToken) {
      headers.set("Authorization", `Bearer ${accessToken}`)
      response = await doFetch()
    }
  }

  if (response.status === 204) {
    return undefined as T
  }

  const contentType = response.headers.get("content-type") ?? ""
  const body = contentType.includes("application/json")
    ? ((await response.json().catch(() => null)) as {
        error?: { message?: string; code?: string }
        message?: string
      } | null)
    : null

  if (!response.ok) {
    let message = body?.error?.message?.trim() || body?.message?.trim() || "The request could not be completed."
    if ((response.status === 502 || response.status === 503) && baseUrl.includes("ngrok")) {
      message =
        "Cannot reach the API through ngrok. Confirm the server is running and ngrok points to the correct port, then restart Expo with --clear."
    } else if (!body && contentType.includes("text/html")) {
      message =
        "The server returned a web page instead of JSON. Check EXPO_PUBLIC_API_BASE_URL and restart Expo after changing .env."
    }
    const error = new Error(message) as ApiFailure
    error.status = response.status
    error.code = body?.error?.code
    throw error
  }

  return body as T
}