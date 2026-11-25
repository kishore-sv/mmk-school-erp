import type { NextRequest } from "next/server"

import { verifyAccessToken } from "@/lib/access-token"

export type SessionCookieConfig = {
  access: string
  refresh: string
  csrf: string
  accessSecretEnv: "PLATFORM_ACCESS_TOKEN_SECRET" | "SCHOOL_ACCESS_TOKEN_SECRET"
  refreshUrl: string
}

export type RefreshResult = {
  accessToken: string | null
  setCookies: string[]
  ok: boolean
  invalid: boolean
}

export function cookieValueFromSetCookie(header: string, name: string): string | null {
  const prefix = `${name}=`
  if (!header.startsWith(prefix)) {
    return null
  }
  const rest = header.slice(prefix.length)
  const end = rest.indexOf(";")
  const raw = end === -1 ? rest : rest.slice(0, end)
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

export function applySetCookies(target: Response, setCookies: string[]) {
  for (const cookie of setCookies) {
    target.headers.append("set-cookie", cookie)
  }
}

export function parseCookieHeader(header: string): Record<string, string> {
  const jar: Record<string, string> = {}
  if (!header) {
    return jar
  }
  for (const part of header.split(";")) {
    const separator = part.indexOf("=")
    if (separator === -1) {
      continue
    }
    const name = part.slice(0, separator).trim()
    const value = part.slice(separator + 1).trim()
    if (name) {
      jar[name] = value
    }
  }
  return jar
}

export function serializeCookieJar(jar: Record<string, string>): string {
  return Object.entries(jar)
    .map(([name, value]) => `${name}=${value}`)
    .join("; ")
}

export function mergeSetCookiesIntoRequest(
  request: NextRequest,
  setCookies: string[],
  config: SessionCookieConfig,
): Headers {
  const headers = new Headers(request.headers)
  const jar = parseCookieHeader(headers.get("cookie") ?? "")
  for (const line of setCookies) {
    for (const name of [config.access, config.refresh, config.csrf]) {
      const value = cookieValueFromSetCookie(line, name)
      if (value) {
        jar[name] = value
      }
    }
  }
  headers.set("cookie", serializeCookieJar(jar))
  return headers
}

export async function refreshSessionAtEdge(
  request: NextRequest,
  config: SessionCookieConfig,
  extraHeaders?: Record<string, string>,
): Promise<RefreshResult> {
  const csrf = request.cookies.get(config.csrf)?.value
  const refresh = request.cookies.get(config.refresh)?.value
  if (!csrf || !refresh) {
    return { accessToken: null, setCookies: [], ok: false, invalid: true }
  }
  const target = process.env.API_PROXY_TARGET ?? "http://127.0.0.1:4000"
  try {
    const response = await fetch(`${target}${config.refreshUrl}`, {
      method: "POST",
      headers: {
        cookie: request.headers.get("cookie") ?? "",
        origin: request.nextUrl.origin,
        "x-csrf-token": csrf,
        ...extraHeaders,
      },
      cache: "no-store",
    })
    if (!response.ok) {
      return {
        accessToken: null,
        setCookies: [],
        ok: false,
        invalid: response.status === 401 || response.status === 403,
      }
    }
    const setCookies =
      typeof response.headers.getSetCookie === "function"
        ? response.headers.getSetCookie()
        : []
    let accessToken: string | null = null
    for (const cookie of setCookies) {
      const value = cookieValueFromSetCookie(cookie, config.access)
      if (value) {
        accessToken = value
      }
    }
    return { accessToken, setCookies, ok: true, invalid: false }
  } catch {
    return { accessToken: null, setCookies: [], ok: false, invalid: false }
  }
}

export async function resolveAccessClaims(
  request: NextRequest,
  config: SessionCookieConfig,
  extraHeaders?: Record<string, string>,
) {
  const secret = process.env[config.accessSecretEnv] ?? ""
  let claims =
    secret && request.cookies.get(config.access)?.value
      ? await verifyAccessToken(request.cookies.get(config.access)!.value!, secret)
      : null
  const rotatedCookies: string[] = []
  let requestHeaders = new Headers(request.headers)
  let refreshAttempted = false
  let sessionInvalid = false

  if (!claims && request.cookies.get(config.refresh)?.value) {
    refreshAttempted = true
    const refreshed = await refreshSessionAtEdge(request, config, extraHeaders)
    sessionInvalid = refreshed.invalid
    if (refreshed.ok) {
      rotatedCookies.push(...refreshed.setCookies)
      requestHeaders = mergeSetCookiesIntoRequest(request, refreshed.setCookies, config)
      const jar = parseCookieHeader(requestHeaders.get("cookie") ?? "")
      const accessValue = jar[config.access]
      if (accessValue && secret) {
        claims = await verifyAccessToken(accessValue, secret)
      } else if (refreshed.accessToken && secret) {
        claims = await verifyAccessToken(refreshed.accessToken, secret)
      }
    }
  }

  return { claims, rotatedCookies, requestHeaders, refreshAttempted, sessionInvalid }
}

export async function sessionAliveAtEdge(
  cookieHeader: string,
  meUrl: string,
  extraHeaders?: Record<string, string>,
): Promise<boolean | null> {
  const target = process.env.API_PROXY_TARGET ?? "http://127.0.0.1:4000"
  try {
    const response = await fetch(`${target}${meUrl}`, {
      headers: {
        cookie: cookieHeader,
        ...extraHeaders,
      },
      cache: "no-store",
    })
    return response.ok
  } catch {
    return null
  }
}