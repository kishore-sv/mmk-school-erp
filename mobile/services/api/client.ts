import { getApiBaseUrl, MOBILE_CLIENT } from "../../config/env"
import { getMobileAuthBridge } from "../auth/auth-bridge"
import { refreshPortalSession } from "../auth/refresh-session"
import { isAuthError, type ApiFailure } from "./api-error"

const AUTH_SKIP_REFRESH = [
  "/v1/mobile/portal/auth/login",
  "/v1/mobile/portal/auth/refresh",
  "/v1/mobile/portal/auth/logout",
] as const

let refreshInFlight: Promise<boolean> | null = null

function pathSkipsRefresh(path: string): boolean {
  const normalized = path.startsWith("/") ? path : `/${path}`
  return AUTH_SKIP_REFRESH.some((prefix) => normalized.startsWith(prefix))
}

export async function refreshMobileSession(): Promise<boolean> {
  if (refreshInFlight) {
    return refreshInFlight
  }
  const auth = getMobileAuthBridge()
  if (!auth) {
    return false
  }
  const creds = auth.getCredentials()
  if (!creds?.refreshToken || !creds.schoolCode) {
    return false
  }

  refreshInFlight = (async () => {
    try {
      const result = await refreshPortalSession(creds.schoolCode, creds.refreshToken)
      await auth.onSessionRefreshed(result)
      return true
    } catch (error) {
      const failure = error as ApiFailure
      if (isAuthError(failure)) {
        await auth.onSessionExpired()
      }
      return false
    } finally {
      refreshInFlight = null
    }
  })()

  return refreshInFlight
}

export async function mobileApi<T>(
  path: string,
  init: RequestInit & { schoolCode?: string; accessToken?: string } = {},
): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set("x-mmk-client", MOBILE_CLIENT)
  headers.set("accept", "application/json")
  if (init.body && !headers.has("content-type")) {
    headers.set("content-type", "application/json")
  }

  const auth = getMobileAuthBridge()
  let schoolCode = init.schoolCode
  let accessToken = init.accessToken
  if (auth && !accessToken) {
    const creds = auth.getCredentials()
    if (creds) {
      accessToken = creds.accessToken
      schoolCode = schoolCode ?? creds.schoolCode
    }
  }

  if (schoolCode) {
    headers.set("x-mmk-school-code", schoolCode.trim().toLowerCase())
  }
  if (accessToken) {
    headers.set("authorization", `Bearer ${accessToken}`)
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
      signal: init.signal ?? AbortSignal.timeout(25_000),
    })

  let response = await doFetch()

  if (response.status === 401 && !pathSkipsRefresh(path)) {
    const refreshed = await refreshMobileSession()
    if (refreshed) {
      const creds = getMobileAuthBridge()?.getCredentials()
      if (creds?.accessToken) {
        headers.set("authorization", `Bearer ${creds.accessToken}`)
      }
      if (creds?.schoolCode && !schoolCode) {
        headers.set("x-mmk-school-code", creds.schoolCode.trim().toLowerCase())
      }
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
        "Cannot reach your API through ngrok. Run the server on port 4000 and use `ngrok http 4000`, then restart Expo with cache cleared."
    } else if (response.status === 502 || response.status === 503) {
      message = "Cannot reach the API server. Confirm it is running and your device can reach it."
    } else if (!body && contentType.includes("text/html")) {
      message =
        "The server returned an unexpected page instead of JSON. Check EXPO_PUBLIC_API_BASE_URL and ngrok setup."
    }
    const error = new Error(message) as ApiFailure
    error.status = response.status
    error.code = body?.error?.code
    throw error
  }

  return body as T
}

export async function mobileApiArrayBuffer(
  path: string,
  init: RequestInit & { schoolCode?: string; accessToken?: string } = {},
): Promise<ArrayBuffer> {
  const headers = new Headers(init.headers)
  headers.set("x-mmk-client", MOBILE_CLIENT)
  const auth = getMobileAuthBridge()
  let schoolCode = init.schoolCode
  let accessToken = init.accessToken
  if (auth && !accessToken) {
    const creds = auth.getCredentials()
    if (creds) {
      accessToken = creds.accessToken
      schoolCode = schoolCode ?? creds.schoolCode
    }
  }
  if (schoolCode) {
    headers.set("x-mmk-school-code", schoolCode.trim().toLowerCase())
  }
  if (accessToken) {
    headers.set("authorization", `Bearer ${accessToken}`)
  }
  const baseUrl = getApiBaseUrl()
  const url = `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`
  const response = await fetch(url, { ...init, headers, signal: init.signal ?? AbortSignal.timeout(60_000) })
  if (!response.ok) {
    const contentType = response.headers.get("content-type") ?? ""
    if (contentType.includes("application/json")) {
      const body = (await response.json().catch(() => null)) as {
        error?: { message?: string }
        message?: string
      } | null
      const message = body?.error?.message ?? body?.message
      if (message) {
        throw new Error(message)
      }
    }
    throw new Error("The file could not be downloaded.")
  }
  const buffer = await response.arrayBuffer()
  if (buffer.byteLength < 128) {
    throw new Error("The PDF file was incomplete.")
  }
  const header = String.fromCharCode(...new Uint8Array(buffer.slice(0, 5)))
  if (!header.startsWith("%PDF")) {
    throw new Error("The server did not return a valid PDF.")
  }
  return buffer
}