"use client"

import { useEffect } from "react"
import { usePathname, useRouter } from "next/navigation"

import { useFeatureEntitlements } from "@/components/feature-entitlements-provider"
import { SessionLoadingShell } from "@/components/session-loading-shell"

const ALLOWED_ALWAYS = new Set([
  "/dashboard",
  "/help",
  "/support/tickets",
  "/settings-permissions/security",
  "/forbidden",
  "/feature-unavailable",
])

export function FeatureRouteGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { ready, isRouteEnabled } = useFeatureEntitlements()
  const normalized = pathname.endsWith("/") && pathname.length > 1 ? pathname.slice(0, -1) : pathname
  const blocked = ready && !ALLOWED_ALWAYS.has(normalized) && !isRouteEnabled(normalized)

  useEffect(() => {
    if (blocked) {
      router.replace("/feature-unavailable")
    }
  }, [blocked, router])

  // Never render a disabled page, not even for the frame before the redirect.
  if (blocked) {
    return <SessionLoadingShell />
  }

  return children
}
