import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"
import { CANONICAL_HOST, LEGACY_MARKETING_HOSTS } from "@/lib/seo/site-url"

function shouldEnforceCanonicalHost(host: string): boolean {
  return LEGACY_MARKETING_HOSTS.includes(host as (typeof LEGACY_MARKETING_HOSTS)[number])
}

export function proxy(request: NextRequest) {
  const host = request.headers.get("host")?.split(":")[0]?.toLowerCase() ?? ""

  if (!host || host === "localhost" || host.endsWith(".vercel.app")) {
    return NextResponse.next()
  }

  if (shouldEnforceCanonicalHost(host)) {
    const destination = request.nextUrl.clone()
    destination.protocol = "https:"
    destination.host = CANONICAL_HOST
    return NextResponse.redirect(destination, 308)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
}