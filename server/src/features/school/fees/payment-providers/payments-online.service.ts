import { and, eq } from "drizzle-orm"
import { randomUUID } from "node:crypto"
import type { z } from "zod"

import { getDb } from "../../../../db"
import { feePayments } from "../../../../db/schema"
import type { ResolvedSchool } from "../../../../middleware/tenant-host"
import { ApiError } from "../../../platform/errors"
import { getFeeAssignment } from "../fee.context"
import type { onlinePaymentCreateSchema } from "../fee.schemas"
import { parseAmountToPaise } from "../fee.schemas"
import { getActiveProviderConfig, requireActivePaytmConfig } from "./payment-providers.service"
import { getPaymentProviderAdapter } from "./provider.registry"
import { applyVerifiedPaymentSuccess } from "./payment-success"

type OnlinePaymentCreate = z.infer<typeof onlinePaymentCreateSchema>

export type OnlinePaymentActor = {
  recordedByAdminId?: string | null
  payerParentId?: string | null
}

export async function createOnlinePaymentOrder(
  school: ResolvedSchool,
  actor: OnlinePaymentActor | string,
  body: OnlinePaymentCreate,
  callbackBaseUrl: string,
) {
  const paymentActor: OnlinePaymentActor =
    typeof actor === "string" ? { recordedByAdminId: actor, payerParentId: null } : actor
  const assignment = await getFeeAssignment(school, body.assignmentId)
  const balance = assignment.payableTotalPaise - assignment.paidTotalPaise
  const amountPaise = body.amountRupees ? parseAmountToPaise(body.amountRupees) : balance
  if (amountPaise <= 0 || amountPaise > balance) {
    throw new ApiError(400, "VALIDATION_ERROR", "Invalid payment amount.")
  }
  const config = await requireActivePaytmConfig(school.id)
  const internalOrderId = `ONL-${randomUUID()}`
  const db = getDb()
  if (body.idempotencyKey) {
    const [existing] = await db
      .select()
      .from(feePayments)
      .where(
        and(
          eq(feePayments.schoolId, school.id),
          eq(feePayments.idempotencyKey, body.idempotencyKey),
        ),
      )
      .limit(1)
    if (existing) {
      return {
        payment: {
          id: existing.id,
          internalOrderId: existing.internalOrderId,
          amountPaise: existing.amountPaise,
          status: existing.status,
        },
        reused: true,
        checkout: null,
      }
    }
  }
  const adapter = getPaymentProviderAdapter("paytm")
  const initiate = await adapter.initiatePayment(
    config.row.merchantId!,
    config.secrets,
    config.row.environment as "staging" | "production",
    {
      schoolId: school.id,
      internalOrderId,
      amountPaise,
      studentId: assignment.studentId,
      callbackUrl: `${callbackBaseUrl}/v1/school/fees/webhooks/paytm/callback`,
    },
  )
  if (!initiate.providerTransactionToken) {
    const raw = initiate.raw as { body?: { resultInfo?: { resultMsg?: string; resultCode?: string } } }
    const paytmMsg = raw.body?.resultInfo?.resultMsg
    const paytmCode = raw.body?.resultInfo?.resultCode
    const detail =
      paytmMsg && paytmCode ? `Paytm returned ${paytmCode}: ${paytmMsg}.` : "Paytm did not return a transaction token."
    throw new ApiError(
      502,
      "PAYMENT_INIT_FAILED",
      `${detail} Confirm the staging merchant ID, merchant key, and website name (WEBSTAGING) in Fee Management, then try again.`,
    )
  }
  const [payment] = await db
    .insert(feePayments)
    .values({
      schoolId: school.id,
      studentId: assignment.studentId,
      assignmentId: assignment.id,
      amountPaise,
      paymentMethod: "online",
      provider: "paytm",
      status: "initiated",
      internalOrderId,
      providerOrderId: initiate.providerOrderId,
      idempotencyKey: body.idempotencyKey ?? null,
      metadata: initiate.raw,
      payerParentId: paymentActor.payerParentId ?? null,
      recordedByAdminId: paymentActor.recordedByAdminId ?? null,
    })
    .returning()
  const amountInr = (amountPaise / 100).toFixed(2)
  // #region agent log
  fetch("http://127.0.0.1:7583/ingest/64e822e7-5ab6-4c30-9c15-e35a88406adc", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Debug-Session-Id": "d0cc37" },
    body: JSON.stringify({
      sessionId: "d0cc37",
      runId: "pre-fix",
      hypothesisId: "D,E",
      location: "payments-online.service.ts:createOnlinePaymentOrder",
      message: "Online payment order initiate result",
      data: {
        hasTxnToken: Boolean(initiate.providerTransactionToken),
        providerConfigStatus: config.row.status,
        environment: config.row.environment,
        callbackHost: (() => {
          try {
            return new URL(`${callbackBaseUrl}/v1/school/fees/webhooks/paytm/callback`).host
          } catch {
            return "invalid"
          }
        })(),
        rawError: typeof initiate.raw === "object" && initiate.raw && "error" in initiate.raw ? initiate.raw.error : null,
        rawStatus:
          typeof initiate.raw === "object" && initiate.raw && "status" in initiate.raw
            ? initiate.raw.status
            : null,
      },
      timestamp: Date.now(),
    }),
  }).catch(() => {})
  // #endregion
  return {
    payment: {
      id: payment!.id,
      internalOrderId: payment!.internalOrderId,
      amountPaise: payment!.amountPaise,
      status: payment!.status,
    },
    reused: false,
    checkout:
      initiate.providerTransactionToken && config.row.merchantId
        ? {
            provider: "paytm" as const,
            mid: config.row.merchantId,
            orderId: internalOrderId,
            txnToken: initiate.providerTransactionToken,
            amountInr,
            environment: config.row.environment as "staging" | "production",
          }
        : null,
    txnToken: initiate.providerTransactionToken,
    providerRaw: initiate.raw,
  }
}

export async function handlePaytmCallback(school: ResolvedSchool, params: Record<string, string>) {
  const config = await getActiveProviderConfig(school.id, "paytm")
  if (!config) {
    throw new ApiError(400, "PROVIDER_INACTIVE", "Paytm is not active.")
  }
  const adapter = getPaymentProviderAdapter("paytm")
  if (!adapter.verifyCallbackChecksum(config.secrets, params)) {
    throw new ApiError(400, "CHECKSUM_INVALID", "Paytm callback checksum verification failed.")
  }
  const orderId = params.ORDERID ?? params.orderId
  if (!orderId) {
    throw new ApiError(400, "VALIDATION_ERROR", "Order id missing in callback.")
  }
  const db = getDb()
  const [payment] = await db
    .select()
    .from(feePayments)
    .where(and(eq(feePayments.schoolId, school.id), eq(feePayments.internalOrderId, orderId)))
    .limit(1)
  if (!payment) {
    throw new ApiError(404, "NOT_FOUND", "Payment order not found.")
  }
  if (payment.status === "success") {
    return { payment, idempotent: true }
  }
  const statusText = (params.STATUS ?? params.status ?? "").toUpperCase()
  if (statusText !== "TXN_SUCCESS") {
    await db
      .update(feePayments)
      .set({ status: "failed", metadata: params, updatedAt: new Date() })
      .where(eq(feePayments.id, payment.id))
    return { payment: { ...payment, status: "failed" as const }, idempotent: false }
  }
  const status = await adapter.fetchStatus(
    config.row.merchantId!,
    config.secrets,
    config.row.environment as "staging" | "production",
    orderId,
  )
  if (status.status !== "success") {
    throw new ApiError(400, "PAYMENT_NOT_CONFIRMED", "Paytm transaction could not be confirmed.")
  }
  const updated = await applyVerifiedPaymentSuccess(school, payment.id, {
    providerTransactionId: status.providerTransactionId ?? params.TXNID,
    metadata: { callback: params, status: status.raw },
  })
  return { payment: updated, idempotent: false }
}