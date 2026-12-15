import { and, eq, ne } from "drizzle-orm"
import type { z } from "zod"

import { getDb } from "../../../../db"
import { feePaymentProviderConfigs } from "../../../../db/schema"
import { decryptSecret, encryptSecret, maskSecret, type EncryptedSecretPayload } from "../../../../lib/secret-encryption"
import type { ResolvedSchool } from "../../../../middleware/tenant-host"
import { ApiError } from "../../../platform/errors"
import { insertSchoolAudit } from "../../audit"
import { isPaymentProviderGloballyEnabled, listGloballyEnabledProviders } from "../../../platform/payment-gateways/platform-payment-gateways.service"
import type { paytmProviderConfigSchema, razorpayProviderConfigSchema } from "../fee.schemas"
import { getPaymentProviderAdapter } from "./provider.registry"
import type { PaymentProviderId, ProviderSecrets } from "./provider.types"

type PaytmConfigBody = z.infer<typeof paytmProviderConfigSchema>
type RazorpayConfigBody = z.infer<typeof razorpayProviderConfigSchema>

type ConfigRow = typeof feePaymentProviderConfigs.$inferSelect

function configPublic(row: ConfigRow, maskedKey?: string) {
  return {
    id: row.id,
    provider: row.provider,
    environment: row.environment,
    merchantId: row.merchantId,
    status: row.status,
    settings: row.settings,
    maskedMerchantKey: maskedKey ?? null,
    lastVerifiedAt: row.lastVerifiedAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
  }
}

function loadSecrets(row: ConfigRow): ProviderSecrets | null {
  if (!row.encryptedSecrets || typeof row.encryptedSecrets !== "object") {
    return null
  }
  const payload = row.encryptedSecrets as {
    merchantKey?: EncryptedSecretPayload
    webhookSecret?: EncryptedSecretPayload
  }
  if (!payload.merchantKey) {
    return null
  }
  return {
    merchantKey: decryptSecret(payload.merchantKey),
    websiteName: (row.settings as { websiteName?: string } | null)?.websiteName,
    webhookSecret: payload.webhookSecret ? decryptSecret(payload.webhookSecret) : undefined,
  }
}

async function assertProviderGloballyEnabled(provider: PaymentProviderId) {
  const enabled = await isPaymentProviderGloballyEnabled(provider)
  if (!enabled) {
    throw new ApiError(
      400,
      "PROVIDER_DISABLED",
      "This payment gateway is disabled platform-wide and cannot be configured.",
    )
  }
}

export async function listPaymentProviders(school: ResolvedSchool) {
  const rows = await getDb()
    .select()
    .from(feePaymentProviderConfigs)
    .where(eq(feePaymentProviderConfigs.schoolId, school.id))
  const globallyEnabled = await listGloballyEnabledProviders()
  const active = rows.find((row) => row.status === "active")
  return {
    activeProvider: (active?.provider as PaymentProviderId | undefined) ?? null,
    globallyEnabledProviders: globallyEnabled,
    providers: rows.map((row) => configPublic(row, row.encryptedSecrets ? "••••••••" : undefined)),
  }
}

export async function savePaytmProviderConfig(
  school: ResolvedSchool,
  actorId: string,
  body: PaytmConfigBody,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  await assertProviderGloballyEnabled("paytm")
  const db = getDb()
  const [existing] = await db
    .select()
    .from(feePaymentProviderConfigs)
    .where(
      and(eq(feePaymentProviderConfigs.schoolId, school.id), eq(feePaymentProviderConfigs.provider, "paytm")),
    )
    .limit(1)

  let encryptedKey: ReturnType<typeof encryptSecret>
  let maskedKeyForAudit: string
  if (body.merchantKey) {
    encryptedKey = encryptSecret(body.merchantKey)
    maskedKeyForAudit = maskSecret(body.merchantKey)
  } else if (existing?.encryptedSecrets && loadSecrets(existing)?.merchantKey) {
    const prior = existing.encryptedSecrets as { merchantKey?: EncryptedSecretPayload }
    if (!prior.merchantKey) {
      throw new ApiError(400, "VALIDATION_ERROR", "Merchant key is required when configuring Paytm for the first time.")
    }
    encryptedKey = prior.merchantKey
    maskedKeyForAudit = "••••••••"
  } else {
    throw new ApiError(400, "VALIDATION_ERROR", "Merchant key is required when configuring Paytm for the first time.")
  }

  const [row] = await db
    .insert(feePaymentProviderConfigs)
    .values({
      schoolId: school.id,
      provider: "paytm",
      environment: body.environment,
      merchantId: body.merchantId,
      encryptedSecrets: { merchantKey: encryptedKey },
      settings: { websiteName: body.websiteName ?? "WEBSTAGING" },
      status: "configured",
    })
    .onConflictDoUpdate({
      target: [feePaymentProviderConfigs.schoolId, feePaymentProviderConfigs.provider],
      set: {
        environment: body.environment,
        merchantId: body.merchantId,
        encryptedSecrets: { merchantKey: encryptedKey },
        settings: { websiteName: body.websiteName ?? "WEBSTAGING" },
        updatedAt: new Date(),
      },
    })
    .returning()
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "fees.paytm_config_saved",
    entityType: "fee_payment_provider_config",
    entityId: row?.id,
    afterData: { merchantId: body.merchantId, environment: body.environment, maskedKey: maskedKeyForAudit },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  const displayMask = body.merchantKey ? maskSecret(body.merchantKey) : "••••••••"
  return {
    provider: configPublic(row!, displayMask),
  }
}

export async function saveRazorpayProviderConfig(
  school: ResolvedSchool,
  actorId: string,
  body: RazorpayConfigBody,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  await assertProviderGloballyEnabled("razorpay")
  const db = getDb()
  const [existing] = await db
    .select()
    .from(feePaymentProviderConfigs)
    .where(
      and(eq(feePaymentProviderConfigs.schoolId, school.id), eq(feePaymentProviderConfigs.provider, "razorpay")),
    )
    .limit(1)

  let encryptedKey: ReturnType<typeof encryptSecret>
  let encryptedWebhook: ReturnType<typeof encryptSecret> | undefined
  let maskedKeyForAudit: string

  if (body.keySecret) {
    encryptedKey = encryptSecret(body.keySecret)
    maskedKeyForAudit = maskSecret(body.keySecret)
  } else if (existing?.encryptedSecrets && loadSecrets(existing)?.merchantKey) {
    const prior = existing.encryptedSecrets as { merchantKey?: EncryptedSecretPayload }
    if (!prior.merchantKey) {
      throw new ApiError(400, "VALIDATION_ERROR", "Key secret is required when configuring Razorpay for the first time.")
    }
    encryptedKey = prior.merchantKey
    maskedKeyForAudit = "••••••••"
  } else {
    throw new ApiError(400, "VALIDATION_ERROR", "Key secret is required when configuring Razorpay for the first time.")
  }

  if (body.webhookSecret) {
    encryptedWebhook = encryptSecret(body.webhookSecret)
  } else if (existing?.encryptedSecrets) {
    const prior = existing.encryptedSecrets as { webhookSecret?: EncryptedSecretPayload }
    encryptedWebhook = prior.webhookSecret
  }

  const [row] = await db
    .insert(feePaymentProviderConfigs)
    .values({
      schoolId: school.id,
      provider: "razorpay",
      environment: body.environment,
      merchantId: body.keyId,
      encryptedSecrets: {
        merchantKey: encryptedKey,
        ...(encryptedWebhook ? { webhookSecret: encryptedWebhook } : {}),
      },
      settings: {},
      status: "configured",
    })
    .onConflictDoUpdate({
      target: [feePaymentProviderConfigs.schoolId, feePaymentProviderConfigs.provider],
      set: {
        environment: body.environment,
        merchantId: body.keyId,
        encryptedSecrets: {
          merchantKey: encryptedKey,
          ...(encryptedWebhook ? { webhookSecret: encryptedWebhook } : {}),
        },
        updatedAt: new Date(),
      },
    })
    .returning()
  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "fees.razorpay_config_saved",
    entityType: "fee_payment_provider_config",
    entityId: row?.id,
    afterData: { keyId: body.keyId, environment: body.environment, maskedKey: maskedKeyForAudit },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  const displayMask = body.keySecret ? maskSecret(body.keySecret) : "••••••••"
  return { provider: configPublic(row!, displayMask) }
}

export async function activatePaymentProvider(
  school: ResolvedSchool,
  provider: PaymentProviderId,
  active: boolean,
  actorId: string,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  if (active) {
    await assertProviderGloballyEnabled(provider)
  }
  const [row] = await getDb()
    .select()
    .from(feePaymentProviderConfigs)
    .where(
      and(eq(feePaymentProviderConfigs.schoolId, school.id), eq(feePaymentProviderConfigs.provider, provider)),
    )
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "Provider configuration was not found.")
  }
  const db = getDb()
  if (active) {
    await db
      .update(feePaymentProviderConfigs)
      .set({ status: "inactive", updatedAt: new Date() })
      .where(and(eq(feePaymentProviderConfigs.schoolId, school.id), ne(feePaymentProviderConfigs.provider, provider)))
  }
  const [updated] = await db
    .update(feePaymentProviderConfigs)
    .set({
      status: active ? "active" : "inactive",
      updatedAt: new Date(),
    })
    .where(eq(feePaymentProviderConfigs.id, row.id))
    .returning()
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: active ? "fees.provider_activated" : "fees.provider_deactivated",
    entityType: "fee_payment_provider_config",
    entityId: row.id,
    afterData: { provider, active },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return { provider: configPublic(updated!) }
}

export async function verifyPaymentProvider(school: ResolvedSchool, provider: PaymentProviderId, _actorId: string) {
  await assertProviderGloballyEnabled(provider)
  const [row] = await getDb()
    .select()
    .from(feePaymentProviderConfigs)
    .where(
      and(eq(feePaymentProviderConfigs.schoolId, school.id), eq(feePaymentProviderConfigs.provider, provider)),
    )
    .limit(1)
  if (!row || !row.merchantId) {
    throw new ApiError(404, "NOT_FOUND", "Provider configuration is incomplete.")
  }
  const secrets = loadSecrets(row)
  if (!secrets) {
    throw new ApiError(400, "NOT_CONFIGURED", "Provider secrets are missing.")
  }
  const adapter = getPaymentProviderAdapter(provider)
  try {
    if (provider === "razorpay") {
      const probe = await adapter.initiatePayment(
        row.merchantId!,
        secrets,
        row.environment as "staging" | "production",
        {
          schoolId: school.id,
          internalOrderId: `VERIFY-${Date.now()}`,
          amountPaise: 100,
          studentId: school.id,
          callbackUrl: "https://localhost/verify",
        },
      )
      if (!probe.providerOrderId) {
        throw new Error("Razorpay verify order failed")
      }
    } else {
      const probeOrderId = `VERIFY-${Date.now()}`
      await adapter.fetchStatus(row.merchantId, secrets, row.environment as "staging" | "production", probeOrderId)
    }
    const verifiedStatus = row.status === "active" ? "active" : "verified"
    const [updated] = await getDb()
      .update(feePaymentProviderConfigs)
      .set({ status: verifiedStatus, lastVerifiedAt: new Date(), updatedAt: new Date() })
      .where(eq(feePaymentProviderConfigs.id, row.id))
      .returning()
    return { provider: configPublic(updated!), verified: true }
  } catch {
    const failedStatus = row.status === "active" ? "active" : "verification_failed"
    const [updated] = await getDb()
      .update(feePaymentProviderConfigs)
      .set({ status: failedStatus, updatedAt: new Date() })
      .where(eq(feePaymentProviderConfigs.id, row.id))
      .returning()
    return { provider: configPublic(updated!), verified: false }
  }
}

export async function requireActivePaytmConfig(schoolId: string) {
  const active = await requireActiveOnlinePaymentProvider(schoolId)
  if (active.row.provider !== "paytm") {
    throw new ApiError(400, "PROVIDER_INACTIVE", "Paytm is not the active payment gateway for this school.")
  }
  return active
}

export async function requireActiveOnlinePaymentProvider(schoolId: string) {
  const [row] = await getDb()
    .select()
    .from(feePaymentProviderConfigs)
    .where(and(eq(feePaymentProviderConfigs.schoolId, schoolId), eq(feePaymentProviderConfigs.status, "active")))
    .limit(1)

  if (!row) {
    throw new ApiError(
      400,
      "PROVIDER_NOT_CONFIGURED",
      "No payment gateway is active for this school. Configure and activate Paytm or Razorpay under Settings → Payment gateways.",
    )
  }
  const provider = row.provider as PaymentProviderId
  if (!(await isPaymentProviderGloballyEnabled(provider))) {
    throw new ApiError(
      400,
      "PROVIDER_DISABLED",
      "The active payment gateway is disabled platform-wide. Choose another gateway or contact platform support.",
    )
  }
  if (!row.merchantId) {
    throw new ApiError(400, "PROVIDER_NOT_CONFIGURED", "Merchant credentials are incomplete. Re-save the provider configuration.")
  }
  const secrets = loadSecrets(row)
  if (!secrets) {
    throw new ApiError(
      400,
      "PROVIDER_NOT_CONFIGURED",
      "Provider secrets could not be read. Re-enter credentials and save, then activate again.",
    )
  }
  return { row, secrets, provider }
}

export async function getProviderConfigForPayment(schoolId: string, provider: PaymentProviderId) {
  const [row] = await getDb()
    .select()
    .from(feePaymentProviderConfigs)
    .where(and(eq(feePaymentProviderConfigs.schoolId, schoolId), eq(feePaymentProviderConfigs.provider, provider)))
    .limit(1)
  if (!row?.merchantId) {
    return null
  }
  const secrets = loadSecrets(row)
  if (!secrets) {
    return null
  }
  return { row, secrets }
}

export async function getActiveProviderConfig(schoolId: string, provider: PaymentProviderId) {
  const [row] = await getDb()
    .select()
    .from(feePaymentProviderConfigs)
    .where(
      and(
        eq(feePaymentProviderConfigs.schoolId, schoolId),
        eq(feePaymentProviderConfigs.provider, provider),
        eq(feePaymentProviderConfigs.status, "active"),
      ),
    )
    .limit(1)
  if (!row) {
    return null
  }
  const secrets = loadSecrets(row)
  if (!secrets || !row.merchantId) {
    return null
  }
  return { row, secrets }
}