import { NextResponse, type NextRequest } from "next/server"

import { parseAdmissionHost } from "@/lib/host"

const APPLICANT_TOKEN_COOKIE = "mmk_admission_applicant_token"

export function middleware(request: NextRequest) {
  const host = request.headers.get("host") ?? ""
  const parsed = parseAdmissionHost(host)
  const { pathname } = request.nextUrl

  if (pathname.startsWith("/api/")) {
    const headers = new Headers(request.headers)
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

  const headers = new Headers(request.headers)
  headers.set("x-mmk-school-host", host)

  const authed = Boolean(
    request.cookies.get(APPLICANT_TOKEN_COOKIE)?.value || request.headers.get("x-admission-applicant-token"),
  )
  const isProtected = pathname.startsWith("/portal")

  if (pathname === "/login" || pathname === "/signup") {
    const url = request.nextUrl.clone()
    url.pathname = "/"
    url.searchParams.set("auth", pathname === "/login" ? "login" : "signup")
    return NextResponse.redirect(url)
  }

  if (isProtected && !authed) {
    const url = request.nextUrl.clone()
    url.pathname = "/"
    url.searchParams.set("auth", "login")
    url.searchParams.set("next", pathname)
    return NextResponse.redirect(url)
  }

  return NextResponse.next({ request: { headers } })
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.webmanifest|icons|illustrations).*)",
  ],
}