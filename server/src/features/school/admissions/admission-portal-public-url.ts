import type { Env } from "../../../config/env"

/** Base domain for {school-code}.{domain} admission sites (no protocol). */
export function admissionsPublicSiteBaseDomain(env: Env): string | null {
  const override = env.SCHOOL_ADMISSIONS_PUBLIC_BASE_DOMAIN?.trim()
  if (override) {
    return override
  }
  if (env.NODE_ENV === "production") {
    return env.SCHOOL_ADMISSIONS_PRODUCTION_BASE_DOMAIN
  }
  return null
}

export function defaultAdmissionsPublicUrl(schoolCode: string, env: Env): string {
  const code = schoolCode.toLowerCase().trim()
  const base = admissionsPublicSiteBaseDomain(env)
  if (base) {
    return `https://${code}.${base}`
  }
  return `http://${code}.${env.SCHOOL_PORTAL_LOCAL_BASE_DOMAIN}:${env.SCHOOL_ADMISSIONS_LOCAL_PORT}`
}