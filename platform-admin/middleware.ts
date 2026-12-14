import { NextResponse, type NextRequest } from "next/server"

import {
  applySetCookies,
  resolveAccessClaims,
  sessionAliveAtEdge,
  type SessionCookieConfig,
} from "@/lib/session-edge"

const CONFIG: SessionCookieConfig = {
  access: "mmk_platform_access",
  refresh: "mmk_platform_refresh",
  csrf: "mmk_platform_csrf",
  accessSecretEnv: "PLATFORM_ACCESS_TOKEN_SECRET",
  refreshUrl: "/v1/platform/auth/refresh",
}

function clearSessionCookies(response: NextResponse) {
  for (const name of [CONFIG.access, CONFIG.refresh, CONFIG.csrf]) {
    response.cookies.set(name, "", { path: "/", maxAge: 0 })
  }
}

function loginRedirect(request: NextRequest, clearCookies: boolean, search = "") {
  const url = request.nextUrl.clone()
  url.pathname = "/login"
  url.search = search
  const response = NextResponse.redirect(url)
  if (clearCookies) {
    clearSessionCookies(response)
  }
  return response
}

function finish(
  request: NextRequest,
  pathname: string,
  requestHeaders: Headers,
  setCookies: string[],
  redirect?: URL,
): NextResponse {
  requestHeaders.set("x-mmk-pathname", pathname)
  const response = redirect
    ? NextResponse.redirect(redirect)
    : NextResponse.next({ request: { headers: requestHeaders } })
  applySetCookies(response, setCookies)
  return response
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (pathname === "/login" && request.nextUrl.searchParams.get("reauth") === "1") {
    return loginRedirect(request, true)
  }

  const { claims, rotatedCookies, requestHeaders, refreshAttempted, sessionInvalid } =
    await resolveAccessClaims(request, CONFIG)

  const authenticated = Boolean(claims)

  if (pathname === "/forgot-password") {
    if (!authenticated) {
      return finish(request, pathname, requestHeaders, rotatedCookies)
    }
    const url = request.nextUrl.clone()
    url.pathname = claims?.mcp ? "/account/password" : "/dashboard"
    return finish(request, pathname, requestHeaders, rotatedCookies, url)
  }

  if (pathname === "/login") {
    if (!authenticated) {
      return finish(request, pathname, requestHeaders, rotatedCookies)
    }
    const alive = await sessionAliveAtEdge(requestHeaders.get("cookie") ?? "", "/v1/platform/auth/me")
    if (alive === false) {
      return loginRedirect(request, true)
    }
    const url = request.nextUrl.clone()
    url.pathname = claims?.mcp ? "/account/password" : "/dashboard"
    return finish(request, pathname, requestHeaders, rotatedCookies, url)
  }

  if (!authenticated) {
    const clearCookies = sessionInvalid || !request.cookies.get(CONFIG.refresh)?.value
    return loginRedirect(request, clearCookies, sessionInvalid ? "?expired=1" : "")
  }

  if (claims?.mcp && pathname !== "/account/password") {
    const url = request.nextUrl.clone()
    url.pathname = "/account/password"
    return finish(request, pathname, requestHeaders, rotatedCookies, url)
  }

  return finish(request, pathname, requestHeaders, rotatedCookies)
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|logo|socket\\.io|sw\\.js|icons|manifest\\.webmanifest).*)",
  ],
}