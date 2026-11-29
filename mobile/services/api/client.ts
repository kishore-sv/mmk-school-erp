import { getApiBaseUrl, MOBILE_CLIENT } from "../../config/env"
import { toApiFailure, type ApiFailure } from "./api-error"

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
  if (init.schoolCode) {
    headers.set("x-mmk-school-code", init.schoolCode.trim().toLowerCase())
  }
  if (init.accessToken) {
    headers.set("authorization", `Bearer ${init.accessToken}`)
  }

  const baseUrl = getApiBaseUrl()
  const url = `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`
  if (baseUrl.includes("ngrok")) {
    headers.set("ngrok-skip-browser-warning", "true")
  }
  const response = await fetch(url, { ...init, headers })

  if (response.status === 204) {
    return undefined as T
  }

  const body = (await response.json().catch(() => null)) as {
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

  return body as T
}