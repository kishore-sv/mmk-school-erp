import { and, eq } from "drizzle-orm"
import type { z } from "zod"

import { getDb } from "../../../../db"
import { feePaymentProviderConfigs } from "../../../../db/schema"
import { decryptSecret, encryptSecret, maskSecret, type EncryptedSecretPayload } from "../../../../lib/secret-encryption"
import type { ResolvedSchool } from "../../../../middleware/tenant-host"
import { ApiError } from "../../../platform/errors"
import { insertSchoolAudit } from "../../audit"
import type { paytmProviderConfigSchema } from "../fee.schemas"
import { getPaymentProviderAdapter } from "./provider.registry"
import type { PaymentProviderId, ProviderSecrets } from "./provider.types"

type PaytmConfigBody = z.infer<typeof paytmProviderConfigSchema>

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
  const payload = row.encryptedSecrets as { merchantKey?: EncryptedSecretPayload }
  if (!payload.merchantKey) {
    return null
  }
  return {
    merchantKey: decryptSecret(payload.merchantKey),
    websiteName: (row.settings as { websiteName?: string } | null)?.websiteName,
  }
}

export async function listPaymentProviders(school: ResolvedSchool) {
  const rows = await getDb()
    .select()
    .from(feePaymentProviderConfigs)
    .where(eq(feePaymentProviderConfigs.schoolId, school.id))
  return {
    providers: rows.map((row) => configPublic(row, row.encryptedSecrets ? "••••••••" : undefined)),
  }
}

export async function savePaytmProviderConfig(
  school: ResolvedSchool,
  actorId: string,
  body: PaytmConfigBody,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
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
        status: "configured",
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

export async function activatePaymentProvider(
  school: ResolvedSchool,
  provider: PaymentProviderId,
  active: boolean,
  actorId: string,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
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
  const [updated] = await getDb()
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

export async function verifyPaymentProvider(school: ResolvedSchool, provider: PaymentProviderId, actorId: string) {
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
    const probeOrderId = `VERIFY-${Date.now()}`
    await adapter.fetchStatus(row.merchantId, secrets, row.environment as "staging" | "production", probeOrderId)
    const [updated] = await getDb()
      .update(feePaymentProviderConfigs)
      .set({ status: "verified", lastVerifiedAt: new Date(), updatedAt: new Date() })
      .where(eq(feePaymentProviderConfigs.id, row.id))
      .returning()
    return { provider: configPublic(updated!), verified: true }
  } catch {
    const [updated] = await getDb()
      .update(feePaymentProviderConfigs)
      .set({ status: "verification_failed", updatedAt: new Date() })
      .where(eq(feePaymentProviderConfigs.id, row.id))
      .returning()
    return { provider: configPublic(updated!), verified: false }
  }
}

export async function requireActivePaytmConfig(schoolId: string) {
  const [row] = await getDb()
    .select()
    .from(feePaymentProviderConfigs)
    .where(and(eq(feePaymentProviderConfigs.schoolId, schoolId), eq(feePaymentProviderConfigs.provider, "paytm")))
    .limit(1)

  if (!row) {
    throw new ApiError(
      400,
      "PROVIDER_NOT_CONFIGURED",
      "Paytm is not configured for this school. Ask an administrator to add merchant credentials in Fee Management.",
    )
  }
  if (row.status !== "active") {
    throw new ApiError(
      400,
      "PROVIDER_INACTIVE",
      row.status === "verified"
        ? "Paytm is verified but not activated yet. In Fee Management → Collections → Payment providers, click “Activate for online payments”."
        : "Paytm is not active for online payments. Activate it from Fee Management → Collections → Payment providers.",
    )
  }
  if (!row.merchantId) {
    throw new ApiError(400, "PROVIDER_NOT_CONFIGURED", "Paytm merchant ID is missing. Re-save the provider configuration.")
  }
  const secrets = loadSecrets(row)
  if (!secrets) {
    throw new ApiError(
      400,
      "PROVIDER_NOT_CONFIGURED",
      "Paytm merchant key could not be read. Re-enter the merchant key and save, then activate the provider again.",
    )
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