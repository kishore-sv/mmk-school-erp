import { clearApplicantToken, readApplicantToken } from "@/lib/applicant-session"

export type ApiFailure = Error & {
  status: number
  code?: string
}

const SCHOOL_BASE = "/api/v1/school"

export async function schoolApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body && !headers.has("content-type")) {
    headers.set("content-type", "application/json")
  }
  const token = readApplicantToken()
  if (token) {
    headers.set("x-admission-applicant-token", token)
  }
  const normalized = path.startsWith("/") ? path : `/${path}`
  const response = await fetch(`${SCHOOL_BASE}${normalized}`, {
    ...init,
    headers,
    credentials: "include",
  })
  if (response.status === 401 && typeof window !== "undefined") {
    clearApplicantToken()
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null
    const error = new Error(body?.error?.message ?? "Request failed.") as ApiFailure
    error.status = response.status
    error.code = body?.error?.code
    throw error
  }
  if (response.status === 204) {
    return undefined as T
  }
  return (await response.json()) as T
}

export async function fetchPublicWebsite() {
  return schoolApi<import("@/lib/admission-types").PublishedWebsiteResponse>("/admissions/public/website")
}

export async function fetchPortalContext() {
  return schoolApi<import("@/lib/admission-types").PortalContextResponse>("/admissions/public/context")
}