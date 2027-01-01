import {
  API_FEATURE_AUTH_ALLOWLIST_PREFIXES,
  apiFeatureRequirement,
  buildApiFeatureRules,
  type ApiFeatureRule,
} from "@mmk/entitlements"

const SCHOOL_ADMIN_RULES = buildApiFeatureRules()

const ADMISSION_BUILDER_RULE: ApiFeatureRule = {
  prefix: "/admission-portal-builder",
  featureKey: "admissions_portal_config",
  matchPath: (path) => {
    if (path.includes("/website")) {
      return "website_cms"
    }
    if (path.includes("/portal")) {
      return "admissions_portal_config"
    }
    return "website_cms"
  },
}

const SCHOOL_ADMIN_RULES_WITH_BUILDER = [ADMISSION_BUILDER_RULE, ...SCHOOL_ADMIN_RULES].sort(
  (a, b) => b.prefix.length - a.prefix.length,
)

const PORTAL_RULES: ApiFeatureRule[] = [
  { prefix: "/realtime/chat", featureKey: "communication_chat" },
  { prefix: "/realtime/notifications", featureKey: "notifications" },
  { prefix: "/realtime/announcements", featureKey: "announcements" },
  { prefix: "/homework", featureKey: "homework" },
  { prefix: "/marks", featureKey: "examinations" },
  { prefix: "/exams", featureKey: "exam_timetable_hall_tickets" },
  { prefix: "/fees", featureKey: "fee_collections" },
  { prefix: "/transport/tracking", featureKey: "transport_vehicle_tracking" },
  { prefix: "/transport", featureKey: "transport_routes" },
  { prefix: "/attendance", featureKey: "attendance_management" },
  { prefix: "/timetable", featureKey: "timetable_schedule" },
  { prefix: "/calendar", featureKey: "school_setup_calendar" },
  { prefix: "/classes", featureKey: "examinations" },
].sort((a, b) => b.prefix.length - a.prefix.length)

const ADMISSION_PUBLIC_RULES: ApiFeatureRule[] = [
  { prefix: "/website", featureKey: "public_website" },
  { prefix: "/context", featureKey: "public_website" },
  { prefix: "/contact", featureKey: "admissions" },
].sort((a, b) => b.prefix.length - a.prefix.length)

const ADMISSION_APPLICANT_RULES: ApiFeatureRule[] = [
  { prefix: "/auth", featureKey: "applicant_auth" },
  { prefix: "/", featureKey: "applicant_applications" },
].sort((a, b) => b.prefix.length - a.prefix.length)

export type FeatureRouterScope = "school_admin" | "portal" | "admission_public" | "admission_applicant"

function normalizePath(path: string): string {
  return (path.split("?")[0] ?? path).replace(/\/+$/, "") || "/"
}

function isAuthAllowlisted(path: string): boolean {
  const normalized = normalizePath(path)
  if (normalized === "/features") {
    return true
  }
  for (const prefix of API_FEATURE_AUTH_ALLOWLIST_PREFIXES) {
    if (normalized === prefix || normalized.startsWith(`${prefix}/`)) {
      return true
    }
  }
  if (normalized.startsWith("/portal/help")) {
    return true
  }
  if (normalized === "/portal/dashboard" || normalized === "/dashboard") {
    return true
  }
  if (normalized === "/portal/profile" || normalized === "/profile") {
    return true
  }
  return false
}

export function featureKeyForRequest(path: string, scope: FeatureRouterScope): string | null {
  const normalized = normalizePath(path)
  if (isAuthAllowlisted(normalized)) {
    return null
  }

  if (scope === "school_admin") {
    return apiFeatureRequirement(normalized, SCHOOL_ADMIN_RULES_WITH_BUILDER)
  }
  if (scope === "portal") {
    return apiFeatureRequirement(normalized, PORTAL_RULES)
  }
  if (scope === "admission_public") {
    return apiFeatureRequirement(normalized, ADMISSION_PUBLIC_RULES)
  }
  if (scope === "admission_applicant") {
    return apiFeatureRequirement(normalized, ADMISSION_APPLICANT_RULES)
  }
  return null
}

export { SCHOOL_ADMIN_RULES_WITH_BUILDER as schoolAdminFeatureRules }