import { router, useSegments } from "expo-router"
import { useEffect } from "react"

import { useSchoolFeatures } from "../../hooks/use-school-features"
import { homeRouteForRole } from "../../lib/portal-navigation"
import { isFeatureTabRoute } from "../../lib/school-features"
import type { PortalRole } from "../../types/portal"

function segmentsToExpoHref(segments: readonly string[]): string {
  return `/${segments.join("/")}`
}

function isAlwaysAllowed(href: string, role: PortalRole): boolean {
  const normalized = href.split("?")[0] ?? href
  if (normalized === `/(${role})` || normalized === `/(${role})/(tabs)` || normalized === `/(${role})/(tabs)/index`) {
    return true
  }
  const allowPrefixes = [
    `/(${role})/profile`,
    `/(${role})/change-password`,
    `/(${role})/help`,
    `/(${role})/(tabs)/more`,
  ]
  return allowPrefixes.some((prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`))
}

export function FeatureRouteGuard({ role }: { role: PortalRole }) {
  const segments = useSegments()
  const { ready, isLinkEnabled } = useSchoolFeatures(role)

  useEffect(() => {
    if (!ready || segments.length < 1) {
      return
    }
    const href = segmentsToExpoHref(segments)
    if (isAlwaysAllowed(href, role) || isFeatureTabRoute(href, role)) {
      return
    }
    if (!isLinkEnabled(href)) {
      router.replace(homeRouteForRole(role) as never)
    }
  }, [ready, segments, isLinkEnabled, role])

  return null
}