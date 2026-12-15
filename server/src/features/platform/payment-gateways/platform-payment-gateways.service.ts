import { eq, sql } from "drizzle-orm"

import { getDb } from "../../../db"
import { feePaymentProviderConfigs, platformPaymentGatewaySettings } from "../../../db/schema"
import type { PaymentProviderId } from "../../school/fees/payment-providers/provider.types"
import { ApiError } from "../errors"
import { insertAudit } from "../audit/audit.repository"

const MANAGED_PROVIDERS: PaymentProviderId[] = ["paytm", "razorpay"]

async function loadPlatformGatewaySettingsRows() {
  try {
    return await getDb().select().from(platformPaymentGatewaySettings)
  } catch {
    // Dev DBs that have not run 0043_payment_multi_gateway yet should still load school provider config.
    return []
  }
}

export async function listPlatformPaymentGateways() {
  const rows = await loadPlatformGatewaySettingsRows()
  const byProvider = new Map(rows.map((row) => [row.provider, row]))
  const usage = await getDb()
    .select({
      provider: feePaymentProviderConfigs.provider,
      count: sql<number>`count(*)::int`,
    })
    .from(feePaymentProviderConfigs)
    .where(eq(feePaymentProviderConfigs.status, "active"))
    .groupBy(feePaymentProviderConfigs.provider)
  const activeSchools = Object.fromEntries(usage.map((row) => [row.provider, row.count]))
  return {
    gateways: MANAGED_PROVIDERS.map((provider) => {
      const row = byProvider.get(provider)
      return {
        provider,
        enabled: row?.enabled ?? provider === "paytm",
        activeSchoolCount: activeSchools[provider] ?? 0,
        updatedAt: row?.updatedAt?.toISOString() ?? null,
      }
    }),
  }
}

export async function isPaymentProviderGloballyEnabled(provider: PaymentProviderId): Promise<boolean> {
  if (!MANAGED_PROVIDERS.includes(provider)) {
    return false
  }
  const rows = await loadPlatformGatewaySettingsRows()
  const row = rows.find((entry) => entry.provider === provider)
  if (!row) {
    return provider === "paytm" || provider === "razorpay"
  }
  return row.enabled
}

export async function updatePlatformPaymentGateway(
  provider: PaymentProviderId,
  enabled: boolean,
  actorId: string,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  if (!MANAGED_PROVIDERS.includes(provider)) {
    throw new ApiError(400, "VALIDATION_ERROR", "Unsupported payment gateway.")
  }
  const db = getDb()
  const [row] = await db
    .insert(platformPaymentGatewaySettings)
    .values({
      provider,
      enabled,
      updatedByPlatformAdminId: actorId,
    })
    .onConflictDoUpdate({
      target: platformPaymentGatewaySettings.provider,
      set: {
        enabled,
        updatedAt: new Date(),
        updatedByPlatformAdminId: actorId,
      },
    })
    .returning()
  await insertAudit(db, {
    actorAdminId: actorId,
    action: enabled ? "platform.payment_gateway_enabled" : "platform.payment_gateway_disabled",
    entityType: "platform_payment_gateway_settings",
    entityId: provider,
    afterData: { provider, enabled },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return { gateway: { provider: row!.provider, enabled: row!.enabled, updatedAt: row!.updatedAt.toISOString() } }
}

export async function listGloballyEnabledProviders(): Promise<PaymentProviderId[]> {
  const rows = await loadPlatformGatewaySettingsRows()
  if (rows.length === 0) {
    return [...MANAGED_PROVIDERS]
  }
  const enabled = new Set(rows.filter((row) => row.enabled).map((row) => row.provider as PaymentProviderId))
  return MANAGED_PROVIDERS.filter((provider) => enabled.has(provider))
}