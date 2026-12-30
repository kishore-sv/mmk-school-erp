"use client"

import { useEffect, useMemo } from "react"
import { usePathname, useRouter } from "next/navigation"

import { resourceForHref } from "@/lib/permission-resources"

import { useFeatureEntitlements } from "./feature-entitlements-provider"
import { useAuthorization } from "./authorization-provider"
import { SessionLoadingShell } from "./session-loading-shell"

const PUBLIC_PATHS = new Set(["/account/password"])

const FALLBACK_HREFS = [
  "/fee-management/structures",
  "/fee-management/collections",
  "/student-management/directory",
  "/dashboard",
]

function pathnameAllowsAccess(
  pathname: string,
  ready: boolean,
  canRead: (href: string) => boolean,
): boolean {
  if (!ready) {
    return false
  }
  if (PUBLIC_PATHS.has(pathname)) {
    return true
  }
  const resource = resourceForHref(pathname)
  if (!resource) {
    return true
  }
  return canRead(pathname)
}

export function RouteAccessGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { ready: authReady, canRead } = useAuthorization()
  const { ready: featuresReady } = useFeatureEntitlements()
  const ready = authReady && featuresReady
  const allowed = useMemo(
    () => pathnameAllowsAccess(pathname, ready, canRead),
    [pathname, ready, canRead],
  )

  useEffect(() => {
    if (!ready || allowed) {
      return
    }
    if (pathname === "/dashboard") {
      const fallback = FALLBACK_HREFS.find((href) => canRead(href))
      router.replace(fallback ?? "/forbidden")
      return
    }
    router.replace("/forbidden")
  }, [allowed, ready, pathname, canRead, router])

  if (!ready || !allowed) {
    if (!ready) {
      return <SessionLoadingShell />
    }
    return null
  }

  return <>{children}</>
}