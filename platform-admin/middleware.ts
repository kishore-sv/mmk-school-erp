import { NextResponse, type NextRequest } from "next/server"

import { verifyAccessToken } from "@/lib/access-token"

const ACCESS = "mmk_platform_access"
const REFRESH = "mmk_platform_refresh"
const CSRF = "mmk_platform_csrf"

function cookieValueFromSetCookie(header: string, name: string): string | null {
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

function applySetCookies(target: NextResponse, setCookies: string[]) {
  for (const cookie of setCookies) {
    target.headers.append("set-cookie", cookie)
  }
}

function clearSessionCookies(response: NextResponse) {
  response.cookies.set(ACCESS, "", { path: "/", maxAge: 0 })
  response.cookies.set(REFRESH, "", { path: "/", maxAge: 0 })
  response.cookies.set(CSRF, "", { path: "/", maxAge: 0 })
}

function loginRedirect(request: NextRequest, search = "") {
  const url = request.nextUrl.clone()
  url.pathname = "/login"
  url.search = search
  const response = NextResponse.redirect(url)
  clearSessionCookies(response)
  return response
}

type RefreshResult = {
  accessToken: string | null
  setCookies: string[]
}

async function refreshSession(request: NextRequest): Promise<RefreshResult | null> {
  const csrf = request.cookies.get(CSRF)?.value
  const refresh = request.cookies.get(REFRESH)?.value
  if (!csrf || !refresh) {
    return null
  }
  const target = process.env.API_PROXY_TARGET ?? "http://127.0.0.1:4000"
  const response = await fetch(`${target}/v1/platform/auth/refresh`, {
    method: "POST",
    headers: {
      cookie: request.headers.get("cookie") ?? "",
      origin: request.nextUrl.origin,
      "x-csrf-token": csrf,
    },
    cache: "no-store",
  })
  if (!response.ok) {
    return null
  }
  const setCookies =
    typeof response.headers.getSetCookie === "function"
      ? response.headers.getSetCookie()
      : []
  let accessToken: string | null = null
  for (const cookie of setCookies) {
    const value = cookieValueFromSetCookie(cookie, ACCESS)
    if (value) {
      accessToken = value
    }
  }
  return { accessToken, setCookies }
}

async function sessionAlive(request: NextRequest): Promise<boolean> {
  const target = process.env.API_PROXY_TARGET ?? "http://127.0.0.1:4000"
  const response = await fetch(`${target}/v1/platform/auth/me`, {
    headers: { cookie: request.headers.get("cookie") ?? "" },
    cache: "no-store",
  })
  return response.ok
}

function finish(
  request: NextRequest,
  pathname: string,
  setCookies: string[],
  redirect?: URL,
): NextResponse {
  const requestHeaders = new Headers(request.headers)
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
    return loginRedirect(request)
  }

  const secret = process.env.PLATFORM_ACCESS_TOKEN_SECRET ?? ""
  const access = request.cookies.get(ACCESS)?.value
  let claims =
    secret && access ? await verifyAccessToken(access, secret) : null

  const rotatedCookies: string[] = []
  let sessionTrustedFromRefresh = false
  if (!claims && request.cookies.get(REFRESH)?.value) {
    const refreshed = await refreshSession(request)
    if (refreshed) {
      rotatedCookies.push(...refreshed.setCookies)
      if (refreshed.accessToken && secret) {
        claims = await verifyAccessToken(refreshed.accessToken, secret)
        sessionTrustedFromRefresh = Boolean(claims)
      }
    }
  }

  const authenticated = Boolean(claims)

  if (pathname === "/forgot-password") {
    if (!authenticated) {
      return finish(request, pathname, rotatedCookies)
    }
    const url = request.nextUrl.clone()
    url.pathname = claims?.mcp ? "/account/password" : "/dashboard"
    return finish(request, pathname, rotatedCookies, url)
  }

  if (pathname === "/login") {
    if (!authenticated) {
      return finish(request, pathname, rotatedCookies)
    }
    const alive = sessionTrustedFromRefresh || (await sessionAlive(request))
    if (!alive) {
      return loginRedirect(request)
    }
    const url = request.nextUrl.clone()
    url.pathname = claims?.mcp ? "/account/password" : "/dashboard"
    return finish(request, pathname, rotatedCookies, url)
  }

  if (!authenticated) {
    return loginRedirect(request)
  }

  if (claims?.mcp && pathname !== "/account/password") {
    const url = request.nextUrl.clone()
    url.pathname = "/account/password"
    return finish(request, pathname, rotatedCookies, url)
  }

  return finish(request, pathname, rotatedCookies)
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|logo).*)"],
}