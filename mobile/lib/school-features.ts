import { mobileLinkEnabled } from "./entitlements"
import type { PortalRole } from "../types/portal"

export type MobileSchoolFeatures = {
  revision: number
  enabledKeys: Set<string>
}

let cached: MobileSchoolFeatures | null = null

export function getCachedSchoolFeatures() {
  return cached
}

export function setCachedSchoolFeatures(payload: { revision: number; enabledKeys: string[] }) {
  cached = { revision: payload.revision, enabledKeys: new Set(payload.enabledKeys) }
}

export function clearCachedSchoolFeatures() {
  cached = null
}

export function mobileRouteEnabled(expoHref: string, role: PortalRole, options?: { ready?: boolean }) {
  return mobileLinkEnabled(expoHref, role, cached?.enabledKeys ?? null, {
    ready: options?.ready ?? cached !== null,
  })
}
/** Bottom tabs stay visible when their feature is off and show a "not available" screen. */
export function isFeatureTabRoute(href: string, role: PortalRole) {
  const path = href.split("?")[0] ?? href
  return ["timetable", "attendance", "fees"].some((tab) => {
    const root = `/(${role})/(tabs)/${tab}`
    return path === root || path.startsWith(`${root}/`)
  })
}
