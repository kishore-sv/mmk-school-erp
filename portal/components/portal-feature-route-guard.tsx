"use client"

import { useEffect } from "react"
import { usePathname, useRouter } from "next/navigation"

import { PortalPageSkeleton } from "@/components/portal-page-skeleton"
import { usePortalFeatureEntitlements } from "@/lib/feature-entitlements"
import { homeForRole } from "@/lib/navigation"

type PortalRole = "teacher" | "student" | "parent"

function roleFromPathname(pathname: string): PortalRole | null {
  const segment = pathname.split("/").filter(Boolean)[0]
  if (segment === "teacher" || segment === "student" || segment === "parent") {
    return segment
  }
  return null
}

function normalizePath(pathname: string): string {
  return pathname.endsWith("/") && pathname.length > 1 ? pathname.slice(0, -1) : pathname
}

function isAlwaysAllowed(role: PortalRole, pathname: string): boolean {
  const normalized = normalizePath(pathname)
  const allow = new Set([
    `/${role}`,
    `/${role}/settings`,
    `/${role}/help`,
    `/${role}/profile`,
    `/${role}/login`,
  ])
  if (allow.has(normalized)) {
    return true
  }
  return normalized.startsWith(`/${role}/help/`)
}

export function PortalFeatureRouteGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { ready, isRouteEnabled } = usePortalFeatureEntitlements()
  const role = roleFromPathname(pathname)
  const normalized = normalizePath(pathname)
  const blockedRole =
    ready && role && !isAlwaysAllowed(role, normalized) && !isRouteEnabled(role, normalized) ? role : null

  useEffect(() => {
    if (blockedRole) {
      router.replace(homeForRole(blockedRole))
    }
  }, [blockedRole, router])

  // Pages render once features are known, so they never show and then hide content.
  if (!ready || blockedRole) {
    return <PortalPageSkeleton />
  }

  return children
}