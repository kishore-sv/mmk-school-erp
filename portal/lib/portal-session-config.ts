import type { SessionCookieConfig } from "@/lib/session-edge"

export const PORTAL_SESSION: SessionCookieConfig = {
  access: "mmk_portal_access",
  refresh: "mmk_portal_refresh",
  csrf: "mmk_portal_csrf",
  accessSecretEnv: "SCHOOL_ACCESS_TOKEN_SECRET",
  refreshUrl: "/v1/school/portal/auth/refresh",
}