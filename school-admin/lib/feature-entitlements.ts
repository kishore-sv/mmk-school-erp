import { schoolAdminFeatureForHref } from "@/lib/entitlements"

import { navigationSection, type NavSection } from "@/lib/navigation"

export type SchoolFeaturesState = {
  revision: number
  updatedAt: string | null
  enabledKeys: Set<string>
}

type EntitlementFilterOptions = {
  ready?: boolean
}

export function isAdmissionNavVisible(state: SchoolFeaturesState | null): {
  website: boolean
  admissions: boolean
  any: boolean
} {
  if (!state) {
    return { website: true, admissions: true, any: true }
  }
  const website =
    state.enabledKeys.has("public_website") ||
    state.enabledKeys.has("website_cms") ||
    state.enabledKeys.has("website_publish")
  const admissions =
    state.enabledKeys.has("admissions") ||
    state.enabledKeys.has("applications") ||
    state.enabledKeys.has("admissions_dashboard")
  return { website, admissions, any: website || admissions }
}

export function filterHrefByEntitlements(
  state: SchoolFeaturesState | null,
  href: string,
  options?: EntitlementFilterOptions,
): boolean {
  const ready = options?.ready ?? true
  if (!ready || !state) {
    return true
  }
  const key = schoolAdminFeatureForHref(href)
  if (key) {
    return state.enabledKeys.has(key)
  }
  // Module landing pages (e.g. /transport-management) have no feature key of
  // their own: they are only available when at least one child page is.
  const children = navigationSection(href)?.items ?? []
  if (children.length === 0) {
    return true
  }
  return children.some((item) => filterHrefByEntitlements(state, item.href, options))
}

export function filterNavSectionItems(
  section: NavSection,
  state: SchoolFeaturesState | null,
  canRead: (href: string) => boolean,
  options?: EntitlementFilterOptions,
) {
  return section.items.filter(
    (item) => canRead(item.href) && filterHrefByEntitlements(state, item.href, options),
  )
}

/**
 * Hide module headings when every child link is off or not permitted.
 * `section` must be the unfiltered section, so a module whose children were all
 * filtered out is not mistaken for a standalone link.
 */
export function shouldShowNavSection(
  section: NavSection,
  visibleItems: NavSection["items"],
  state: SchoolFeaturesState | null,
  canRead: (href: string) => boolean,
  options?: EntitlementFilterOptions,
): boolean {
  if (section.href === "/dashboard") {
    return true
  }
  if (visibleItems.length > 0) {
    return true
  }
  if (section.items.length === 0) {
    return canRead(section.href) && filterHrefByEntitlements(state, section.href, options)
  }
  return false
}