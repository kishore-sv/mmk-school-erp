import { NextResponse, type NextRequest } from "next/server"

import { parseSchoolAdminHost } from "@/lib/host"
import {
  applySetCookies,
  resolveAccessClaims,
  type SessionCookieConfig,
} from "@/lib/session-edge"

const CONFIG: SessionCookieConfig = {
  access: "mmk_school_access",
  refresh: "mmk_school_refresh",
  csrf: "mmk_school_csrf",
  accessSecretEnv: "SCHOOL_ACCESS_TOKEN_SECRET",
  refreshUrl: "/v1/school/auth/refresh",
}

const PUBLIC = new Set(["/login", "/forgot-password", "/reset-password", "/host-not-found", "/unavailable"])

function loginRedirect(request: NextRequest, clearCookies: boolean) {
  const url = request.nextUrl.clone()
  url.pathname = "/login"
  url.search = clearCookies ? "?expired=1" : ""
  const response = NextResponse.redirect(url)
  if (clearCookies) {
    for (const name of [CONFIG.access, CONFIG.refresh, CONFIG.csrf]) {
      response.cookies.set(name, "", { path: "/", maxAge: 0 })
    }
  }
  return response
}

function finish(
  request: NextRequest,
  requestHeaders: Headers,
  setCookies: string[],
  response?: NextResponse,
): NextResponse {
  const next = response ?? NextResponse.next({ request: { headers: requestHeaders } })
  applySetCookies(next, setCookies)
  return next
}

export async function middleware(request: NextRequest) {
  const host = request.headers.get("host") ?? ""
  const parsed = parseSchoolAdminHost(host)
  const { pathname } = request.nextUrl

  if (pathname.startsWith("/api/")) {
    if (!parsed.ok) {
      return NextResponse.json({ error: { code: "NOT_FOUND", message: "Not found." } }, { status: 404 })
    }
    const headers = new Headers(request.headers)
    headers.set("x-mmk-school-host", host)
    return NextResponse.next({ request: { headers } })
  }

  if (!parsed.ok) {
    if (pathname === "/host-not-found") {
      return NextResponse.next()
    }
    const url = request.nextUrl.clone()
    url.pathname = "/host-not-found"
    return NextResponse.rewrite(url)
  }

  let requestHeaders = new Headers(request.headers)
  requestHeaders.set("x-mmk-school-host", host)

  if (pathname !== "/unavailable" && pathname !== "/host-not-found") {
    const target = process.env.API_PROXY_TARGET ?? "http://127.0.0.1:4000"
    const context = await fetch(`${target}/v1/school/tenant/context`, {
      headers: { "x-mmk-school-host": host },
      cache: "no-store",
    }).catch(() => null)
    if (!context || context.status === 404) {
      const url = request.nextUrl.clone()
      url.pathname = "/host-not-found"
      return NextResponse.rewrite(url)
    }
    const body = (await context.json().catch(() => null)) as { school?: { status?: string } } | null
    if (body?.school?.status === "unavailable" && pathname !== "/unavailable") {
      const url = request.nextUrl.clone()
      url.pathname = "/unavailable"
      return NextResponse.rewrite(url, { request: { headers: requestHeaders } })
    }
  }

  const extraHeaders = { "x-mmk-school-host": host }
  const { claims, rotatedCookies, requestHeaders: mergedHeaders, sessionInvalid } =
    await resolveAccessClaims(request, CONFIG, extraHeaders)
  requestHeaders = mergedHeaders
  requestHeaders.set("x-mmk-school-host", host)

  const authenticated = Boolean(claims)

  if (PUBLIC.has(pathname)) {
    if (authenticated && (pathname === "/login" || pathname === "/forgot-password" || pathname === "/reset-password")) {
      const url = request.nextUrl.clone()
      url.pathname = claims?.mcp ? "/account/password" : "/dashboard"
      return finish(request, requestHeaders, rotatedCookies, NextResponse.redirect(url))
    }
    return finish(request, requestHeaders, rotatedCookies)
  }

  if (!authenticated) {
    const clearCookies = sessionInvalid || !request.cookies.get(CONFIG.refresh)?.value
    return loginRedirect(request, clearCookies)
  }

  if (claims?.mcp && pathname !== "/account/password") {
    const url = request.nextUrl.clone()
    url.pathname = "/account/password"
    return finish(request, requestHeaders, rotatedCookies, NextResponse.redirect(url))
  }

  return finish(request, requestHeaders, rotatedCookies)
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|illustrations|payment-providers|socket\\.io|sw\\.js|icons|manifest\\.webmanifest).*)",
  ],
}