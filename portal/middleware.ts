import { NextResponse, type NextRequest } from "next/server"

import { parsePortalHost } from "@/lib/host"

export function middleware(request: NextRequest) {
  const host = request.headers.get("host") ?? ""
  const parsed = parsePortalHost(host)
  const { pathname } = request.nextUrl

  if (pathname.startsWith("/api/")) {
    if (!parsed) {
      return NextResponse.json({ error: { code: "NOT_FOUND", message: "Not found." } }, { status: 404 })
    }
    const headers = new Headers(request.headers)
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

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set("x-mmk-school-host", host)
  return NextResponse.next({ request: { headers: requestHeaders } })
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|illustrations).*)"],
}