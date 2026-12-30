import { PRODUCT_FEATURES } from "./catalogue"
import type { FeatureSurface } from "./types"

export type ApiFeatureRule = {
  prefix: string
  featureKey: string
  matchPath?: (path: string) => string | null
}

function normalizeHref(pathname: string): string {
  if (pathname.endsWith("/") && pathname.length > 1) {
    return pathname.slice(0, -1)
  }
  return pathname
}

export function buildSchoolAdminHrefMap(): Map<string, string> {
  const map = new Map<string, string>()
  for (const feature of PRODUCT_FEATURES) {
    for (const href of feature.schoolAdminHrefs ?? []) {
      map.set(normalizeHref(href), feature.key)
    }
  }
  return map
}

export function schoolAdminFeatureForHref(pathname: string): string | undefined {
  const normalized = normalizeHref(pathname)
  const map = buildSchoolAdminHrefMap()
  let best: { href: string; key: string } | undefined
  for (const [href, key] of map) {
    if (normalized === href || normalized.startsWith(`${href}/`)) {
      if (!best || href.length > best.href.length) {
        best = { href, key }
      }
    }
  }
  return best?.key
}

export function schoolAdminFeatureForSectionHref(sectionHref: string | undefined): string | undefined {
  if (!sectionHref) {
    return undefined
  }
  return schoolAdminFeatureForHref(sectionHref)
}

function buildPortalHrefMap(role: "teacher" | "student" | "parent"): Map<string, string> {
  const map = new Map<string, string>()
  for (const feature of PRODUCT_FEATURES) {
    const hrefs =
      role === "teacher"
        ? feature.portalTeacherHrefs
        : role === "student"
          ? feature.portalStudentHrefs
          : feature.portalParentHrefs
    for (const href of hrefs ?? []) {
      map.set(normalizeHref(href), feature.key)
    }
  }
  return map
}

export function portalFeatureForHref(
  role: "teacher" | "student" | "parent",
  pathname: string,
): string | undefined {
  const normalized = normalizeHref(pathname)
  const map = buildPortalHrefMap(role)
  let best: { href: string; key: string } | undefined
  for (const [href, key] of map) {
    if (normalized === href || normalized.startsWith(`${href}/`)) {
      if (!best || href.length > best.href.length) {
        best = { href, key }
      }
    }
  }
  return best?.key
}

export function mobileFeatureForRoute(routeSegment: string): string | undefined {
  const normalized = routeSegment.replace(/^\//, "").toLowerCase()
  for (const feature of PRODUCT_FEATURES) {
    for (const route of feature.mobileRoutes ?? []) {
      const r = route.replace(/^\//, "").toLowerCase()
      if (normalized === r || normalized.startsWith(`${r}/`) || normalized.includes(r)) {
        return feature.key
      }
    }
  }
  return undefined
}

/** Expo Router href e.g. `/(parent)/(tabs)/fees` → `/parent/fees`. */
export function expoHrefToPortalPath(href: string): string | null {
  const path = (href.split("?")[0] ?? href).replace(/\/$/, "") || "/"
  const match = path.match(/^\/\((teacher|student|parent)\)(?:\/\(tabs\))?(\/.*)?$/)
  if (!match) {
    return null
  }
  const role = match[1]
  const rest = match[2] ?? ""
  if (!rest) {
    return `/${role}`
  }
  return normalizeHref(`/${role}${rest}`)
}

export function isPortalRouteEnabled(
  role: "teacher" | "student" | "parent",
  pathname: string,
  enabledKeys: Set<string> | null,
  options?: { ready?: boolean },
): boolean {
  const key = portalFeatureForHref(role, pathname)
  if (!key) {
    return true
  }
  const ready = options?.ready ?? true
  if (!ready || !enabledKeys) {
    return true
  }
  return enabledKeys.has(key)
}

export function mobileLinkEnabled(
  expoHref: string,
  role: "teacher" | "student" | "parent",
  enabledKeys: Set<string> | null,
  options?: { ready?: boolean },
): boolean {
  const portalPath = expoHrefToPortalPath(expoHref)
  if (portalPath) {
    // The mobile screen is `transport-routes`; the catalogue (web portal) calls it `transport`.
    const catalogPath = portalPath.replace(/\/transport-routes(?=\/|$)/, "/transport")
    return isPortalRouteEnabled(role, catalogPath, enabledKeys, options)
  }
  const segment = expoHref.replace(/^\//, "").split("?")[0] ?? ""
  const key = mobileFeatureForRoute(segment)
  if (!key) {
    return true
  }
  const ready = options?.ready ?? true
  if (!ready || !enabledKeys) {
    return true
  }
  return enabledKeys.has(key)
}

/** Longest-prefix API rules for school admin + portal mount paths (path relative to router). */
export function buildApiFeatureRules(): ApiFeatureRule[] {
  const rules: ApiFeatureRule[] = []

  const publicWebsiteExtras = [
    { prefix: "/admissions/public/website", featureKey: "public_website" },
    { prefix: "/admissions/public/context", featureKey: "public_website" },
  ]

  for (const extra of publicWebsiteExtras) {
    rules.push(extra)
  }

  const admissionsPublicExtras = [
    { prefix: "/admissions/public/contact", featureKey: "admissions" },
    { prefix: "/admissions/applicant", featureKey: "applicant_applications" },
  ]
  for (const extra of admissionsPublicExtras) {
    rules.push(extra)
  }

  for (const feature of PRODUCT_FEATURES) {
    for (const prefix of feature.apiPathPrefixes ?? []) {
      rules.push({ prefix, featureKey: feature.key })
    }
  }

  rules.sort((a, b) => b.prefix.length - a.prefix.length)
  return rules
}

export function apiFeatureRequirement(path: string, rules: ApiFeatureRule[]): string | null {
  const normalized = (path.split("?")[0] ?? path).replace(/\/+$/, "") || "/"
  for (const rule of rules) {
    if (!normalized.startsWith(rule.prefix)) {
      continue
    }
    if (rule.matchPath) {
      const matched = rule.matchPath(normalized)
      if (matched) {
        return matched
      }
      continue
    }
    return rule.featureKey
  }
  return null
}

export const API_FEATURE_AUTH_ALLOWLIST_PREFIXES = [
  "/auth",
  "/portal/auth",
  "/tenant/context",
  "/features",
  "/help/help",
]

export function categoriesForSelector(): string[] {
  const seen = new Set<string>()
  const ordered: string[] = []
  for (const feature of PRODUCT_FEATURES) {
    if (!seen.has(feature.category)) {
      seen.add(feature.category)
      ordered.push(feature.category)
    }
  }
  return ordered
}

export function featuresByCategory(): Map<string, typeof PRODUCT_FEATURES> {
  const map = new Map<string, typeof PRODUCT_FEATURES>()
  for (const feature of PRODUCT_FEATURES) {
    const list = map.get(feature.category) ?? []
    list.push(feature)
    map.set(feature.category, list)
  }
  for (const [, list] of map) {
    list.sort((a, b) => a.displayOrder - b.displayOrder)
  }
  return map
}

export function parentModuleKeys(): string[] {
  return PRODUCT_FEATURES.filter((f) => f.parentKey === null && !f.isCore).map((f) => f.key)
}

export function surfaceFeatures(surface: FeatureSurface): string[] {
  return PRODUCT_FEATURES.filter((f) => f.surfaces.includes(surface) && f.isActive).map((f) => f.key)
}