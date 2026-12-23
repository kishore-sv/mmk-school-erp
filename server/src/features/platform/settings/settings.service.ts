import { env } from "../../../config"

export async function getPlatformSettings() {
  const isProduction = env.NODE_ENV === "production"
  const adminBaseDomain = isProduction
    ? env.SCHOOL_ADMIN_PRODUCTION_BASE_DOMAIN
    : env.SCHOOL_ADMIN_LOCAL_BASE_DOMAIN
  const portalBaseDomain = isProduction
    ? env.SCHOOL_PORTAL_PRODUCTION_BASE_DOMAIN
    : env.SCHOOL_PORTAL_LOCAL_BASE_DOMAIN

  return {
    environment: env.NODE_ENV,
    supportEmail: env.SUPPORT_EMAIL,
    supportPhone: env.SUPPORT_PHONE?.trim() || null,
    supportAvailability: env.SUPPORT_AVAILABILITY?.trim() || null,
    email: {
      provider: env.EMAIL_PROVIDER,
      from: env.EMAIL_FROM,
      replyTo: env.EMAIL_REPLY_TO || null,
    },
    storage: {
      provider: env.STORAGE_PROVIDER,
      bucket: env.STORAGE_BUCKET,
      region: env.STORAGE_REGION,
    },
    tenancy: {
      schoolAdminBaseDomain: adminBaseDomain,
      schoolPortalBaseDomain: portalBaseDomain,
      schoolAdminLocalPort: env.SCHOOL_ADMIN_LOCAL_PORT,
      schoolPortalLocalPort: env.SCHOOL_PORTAL_LOCAL_PORT,
    },
    security: {
      platformLoginRateLimitEnabled: env.PLATFORM_LOGIN_RATE_LIMIT_ENABLED,
      platformLoginAttemptLimit: env.PLATFORM_LOGIN_ATTEMPT_LIMIT,
      platformLoginAttemptWindowSeconds: env.PLATFORM_LOGIN_ATTEMPT_WINDOW_SECONDS,
      otpTtlSeconds: env.OTP_TTL_SECONDS,
      lifecycleOtpRequired: true,
    },
    notifications: {
      pushProvider: env.PUSH_PROVIDER,
      outboxEnabled: env.NOTIFICATION_OUTBOX_ENABLED,
      inlineDelivery: env.NOTIFICATION_INLINE_DELIVERY,
    },
    capabilities: {
      multiFactorAuthentication: false,
      passwordRecoveryEmail: false,
      billingAndInvoicing: false,
      perSchoolDatabase: false,
      schoolAdminImpersonation: false,
    },
  }
}