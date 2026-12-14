import { NextResponse, type NextRequest } from "next/server"

import { parsePortalHost } from "@/lib/host"
import { homeForRole, loginForRole } from "@/lib/navigation"
import { PORTAL_SESSION } from "@/lib/portal-session-config"
import { applySetCookies, resolveAccessClaims } from "@/lib/session-edge"

type PortalRole = "teacher" | "student" | "parent"

function roleFromPath(pathname: string): PortalRole | null {
  if (pathname.startsWith("/teacher")) {
    return "teacher"
  }
  if (pathname.startsWith("/student")) {
    return "student"
  }
  if (pathname.startsWith("/parent")) {
    return "parent"
  }
  return null
}

const SEO_LOGIN_ALIASES: Record<string, string> = {
  "/login": "/",
  "/parent-login": "/parent/login",
  "/student-login": "/student/login",
  "/teacher-login": "/teacher/login",
}

function isPublicPath(pathname: string): boolean {
  if (pathname === "/" || pathname === "/host-not-found" || pathname === "/account/password") {
    return true
  }
  if (pathname in SEO_LOGIN_ALIASES) {
    return true
  }
  if (pathname === "/teacher/login" || pathname === "/teacher/forgot-password" || pathname === "/teacher/reset-password") {
    return true
  }
  if (pathname === "/student/login" || pathname === "/parent/login") {
    return true
  }
  return false
}

function loginRedirect(request: NextRequest, role: PortalRole | null, clearCookies: boolean) {
  const url = request.nextUrl.clone()
  url.pathname = role ? loginForRole(role) : "/"
  url.search = clearCookies ? "?expired=1" : ""
  const response = NextResponse.redirect(url)
  if (clearCookies) {
    for (const name of [PORTAL_SESSION.access, PORTAL_SESSION.refresh, PORTAL_SESSION.csrf]) {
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
  const parsed = parsePortalHost(host)
  const { pathname } = request.nextUrl

  if (pathname.startsWith("/api/")) {
    const tenantHostOverride = request.nextUrl.searchParams.get("mmk_school_host")?.trim()
    const headers = new Headers(request.headers)
    if (tenantHostOverride) {
      headers.set("x-mmk-school-host", tenantHostOverride)
      return NextResponse.next({ request: { headers } })
    }
    if (!parsed) {
      return NextResponse.json({ error: { code: "NOT_FOUND", message: "Not found." } }, { status: 404 })
    }
    headers.set("x-mmk-school-host", host)
    return NextResponse.next({ request: { headers } })
  }

  if (!parsed) {
    if (pathname === "/host-not-found") {
      return NextResponse.next()
    }
    const url = request.nextUrl.clone()
    url.pathname = "/host-not-found"
    return NextResponse.rewrite(url)
  }

  const aliasTarget = SEO_LOGIN_ALIASES[pathname]
  if (aliasTarget && aliasTarget !== pathname) {
    const url = request.nextUrl.clone()
    url.pathname = aliasTarget
    return NextResponse.redirect(url, pathname === "/login" ? 308 : 301)
  }

  let requestHeaders = new Headers(request.headers)
  requestHeaders.set("x-mmk-school-host", host)

  const extraHeaders = { "x-mmk-school-host": host }
  const { claims, rotatedCookies, requestHeaders: mergedHeaders, sessionInvalid } = await resolveAccessClaims(
    request,
    PORTAL_SESSION,
    extraHeaders,
  )
  requestHeaders = mergedHeaders
  requestHeaders.set("x-mmk-school-host", host)

  const pathRole = roleFromPath(pathname)
  const authenticated = Boolean(claims?.rol)

  if (isPublicPath(pathname)) {
    if (authenticated && claims && pathname.endsWith("/login")) {
      const url = request.nextUrl.clone()
      url.pathname = claims.mcp ? "/account/password" : homeForRole(claims.rol)
      return finish(request, requestHeaders, rotatedCookies, NextResponse.redirect(url))
    }
    return finish(request, requestHeaders, rotatedCookies)
  }

  if (!pathRole) {
    return finish(request, requestHeaders, rotatedCookies)
  }

  if (!authenticated) {
    const clearCookies = sessionInvalid || !request.cookies.get(PORTAL_SESSION.refresh)?.value
    return finish(request, requestHeaders, rotatedCookies, loginRedirect(request, pathRole, clearCookies))
  }

  if (claims!.rol !== pathRole) {
    const url = request.nextUrl.clone()
    url.pathname = homeForRole(claims!.rol)
    return finish(request, requestHeaders, rotatedCookies, NextResponse.redirect(url))
  }

  if (claims!.mcp && pathname !== "/account/password") {
    const url = request.nextUrl.clone()
    url.pathname = "/account/password"
    return finish(request, requestHeaders, rotatedCookies, NextResponse.redirect(url))
  }

  return finish(request, requestHeaders, rotatedCookies)
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|illustrations|socket\\.io).*)"],
}