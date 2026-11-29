export type ApiFailure = Error & {
  status: number
  code?: string
  details?: Array<{ path: string; message: string }>
}

const CSRF = "mmk_portal_csrf"
const AUTH_BASE = "/api/v1/school/portal/auth"
const FEATURES_BASE = "/api/v1/school/portal"
let refreshInFlight: Promise<boolean> | null = null

function readCsrf(): string | undefined {
  const csrf = document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${CSRF}=`))
    ?.slice(`${CSRF}=`.length)
  return csrf ? decodeURIComponent(csrf) : undefined
}

async function refreshSession(): Promise<boolean> {
  if (refreshInFlight) {
    return refreshInFlight
  }
  const csrf = readCsrf()
  if (!csrf) {
    return false
  }
  refreshInFlight = fetch(`${AUTH_BASE}/refresh`, {
    method: "POST",
    credentials: "include",
    headers: { "x-csrf-token": csrf },
  })
    .then((response) => response.ok)
    .catch(() => false)
    .finally(() => {
      refreshInFlight = null
    })
  return refreshInFlight
}

async function portalFetch<T>(base: string, path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body && !headers.has("content-type")) {
    headers.set("content-type", "application/json")
  }
  const method = (init.method ?? "GET").toUpperCase()
  if (method !== "GET" && method !== "HEAD") {
    const csrf = readCsrf()
    if (csrf) {
      headers.set("x-csrf-token", csrf)
    }
  }

  const normalized = path.startsWith("/") ? path : `/${path}`
  const url = `${base}${normalized}`

  const request = () =>
    fetch(url, {
      ...init,
      headers,
      credentials: "include",
    })

  let response = await request()
  if (response.status === 401 && !normalized.includes("/login") && !normalized.includes("/refresh")) {
    const refreshed = await refreshSession()
    if (refreshed) {
      response = await request()
    }
  }

  if (response.status === 204) {
    return undefined as T
  }
  const body = (await response.json().catch(() => null)) as {
    error?: { message?: string; code?: string; details?: ApiFailure["details"] }
    message?: string
  } | null
  if (!response.ok) {
    const serverMessage = body?.error?.message?.trim() || body?.message?.trim()
    const error = new Error(serverMessage || "The request could not be completed.") as ApiFailure
    error.status = response.status
    error.code = body?.error?.code
    error.details = body?.error?.details
    throw error
  }
  return body as T
}

/** Portal authentication (`/portal/auth/*`). */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  return portalFetch<T>(AUTH_BASE, path, init)
}

/** Signed-in portal features (`/portal/*`). */
export async function portalApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  return portalFetch<T>(FEATURES_BASE, path, init)
}