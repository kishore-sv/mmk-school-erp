import { env } from "../../../config"
import { hostFromRequest } from "../../../middleware/tenant-host"
import { parseTenantHost, type HostConfig } from "../../../tenant/host"

function tenantHostConfig(): HostConfig {
  return {
    schoolAdminLocalBaseDomain: env.SCHOOL_ADMIN_LOCAL_BASE_DOMAIN,
    schoolPortalLocalBaseDomain: env.SCHOOL_PORTAL_LOCAL_BASE_DOMAIN,
    schoolAdminProductionBaseDomain: env.SCHOOL_ADMIN_PRODUCTION_BASE_DOMAIN,
    schoolPortalProductionBaseDomain: env.SCHOOL_PORTAL_PRODUCTION_BASE_DOMAIN,
    schoolAdmissionsProductionBaseDomain: env.SCHOOL_ADMISSIONS_PRODUCTION_BASE_DOMAIN,
    schoolAdminLocalPort: env.SCHOOL_ADMIN_LOCAL_PORT,
    portalLocalPort: env.SCHOOL_PORTAL_LOCAL_PORT,
    admissionsLocalPort: env.SCHOOL_ADMISSIONS_LOCAL_PORT,
  }
}

/** Paytm callbacks are registered on the school-admin tenant host (see school.routes webhook). */
export function resolveFeePaymentCallbackBase(req: { header(name: string): string | undefined; protocol: string }): string {
  const rawHost = hostFromRequest(req)
  const parsed = parseTenantHost(rawHost, tenantHostConfig())
  const schoolCode = parsed.ok ? parsed.label : null

  if (env.NODE_ENV === "production" && schoolCode) {
    return `https://${schoolCode}.${env.SCHOOL_ADMIN_PRODUCTION_BASE_DOMAIN}`
  }

  if (schoolCode) {
    const adminLocal = env.SCHOOL_ADMIN_LOCAL_BASE_DOMAIN
    const portalLocal = env.SCHOOL_PORTAL_LOCAL_BASE_DOMAIN
    if (adminLocal === portalLocal) {
      return `http://${schoolCode}.localhost:${env.SCHOOL_ADMIN_LOCAL_PORT}`
    }
    return `http://${schoolCode}.admin.${adminLocal}:${env.SCHOOL_ADMIN_LOCAL_PORT}`
  }

  return `${req.protocol}://${rawHost || `127.0.0.1:${env.PORT}`}`
}