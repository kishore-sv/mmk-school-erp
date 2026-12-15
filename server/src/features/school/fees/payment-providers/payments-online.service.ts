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
import type { OnlineCheckoutPayload } from "./checkout.types"
import {
  getProviderConfigForPayment,
  requireActiveOnlinePaymentProvider,
} from "./payment-providers.service"
import { getPaymentProviderAdapter } from "./provider.registry"
import { applyVerifiedPaymentSuccess } from "./payment-success"
import type { PaymentProviderId } from "./provider.types"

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
  const config = await requireActiveOnlinePaymentProvider(school.id)
  const provider = config.provider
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
  const adapter = getPaymentProviderAdapter(provider)
  const callbackPath =
    provider === "paytm"
      ? "/v1/school/fees/webhooks/paytm/callback"
      : "/v1/school/fees/webhooks/razorpay/callback"
  const initiate = await adapter.initiatePayment(
    config.row.merchantId!,
    config.secrets,
    config.row.environment as "staging" | "production",
    {
      schoolId: school.id,
      internalOrderId,
      amountPaise,
      studentId: assignment.studentId,
      callbackUrl: `${callbackBaseUrl}${callbackPath}`,
    },
  )
  if (provider === "paytm" && !initiate.providerTransactionToken) {
    const raw = initiate.raw as { body?: { resultInfo?: { resultMsg?: string; resultCode?: string } } }
    const paytmMsg = raw.body?.resultInfo?.resultMsg
    const paytmCode = raw.body?.resultInfo?.resultCode
    const detail =
      paytmMsg && paytmCode ? `Paytm returned ${paytmCode}: ${paytmMsg}.` : "Paytm did not return a transaction token."
    throw new ApiError(
      502,
      "PAYMENT_INIT_FAILED",
      `${detail} Confirm the staging merchant ID, merchant key, and website name (WEBSTAGING) in Payment gateways, then try again.`,
    )
  }
  if (provider === "razorpay" && !initiate.providerOrderId) {
    throw new ApiError(502, "PAYMENT_INIT_FAILED", "Razorpay did not return an order id. Check key id and key secret.")
  }
  const [payment] = await db
    .insert(feePayments)
    .values({
      schoolId: school.id,
      studentId: assignment.studentId,
      assignmentId: assignment.id,
      amountPaise,
      paymentMethod: "online",
      provider,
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
  let checkout: OnlineCheckoutPayload | null = null
  if (provider === "paytm" && initiate.providerTransactionToken && config.row.merchantId) {
    checkout = {
      provider: "paytm",
      mid: config.row.merchantId,
      orderId: internalOrderId,
      txnToken: initiate.providerTransactionToken,
      amountInr,
      environment: config.row.environment as "staging" | "production",
    }
  } else if (provider === "razorpay" && config.row.merchantId) {
    checkout = {
      provider: "razorpay",
      keyId: config.row.merchantId,
      razorpayOrderId: initiate.providerOrderId,
      internalOrderId,
      amountPaise,
      paymentId: payment!.id,
      schoolName: school.name,
      environment: config.row.environment as "staging" | "production",
    }
  }
  return {
    payment: {
      id: payment!.id,
      internalOrderId: payment!.internalOrderId,
      amountPaise: payment!.amountPaise,
      status: payment!.status,
    },
    reused: false,
    checkout,
    txnToken: initiate.providerTransactionToken,
    providerRaw: initiate.raw,
  }
}

export async function confirmRazorpayFeePayment(
  school: ResolvedSchool,
  body: {
    feePaymentId: string
    razorpayOrderId: string
    razorpayPaymentId: string
    razorpaySignature: string
  },
) {
  const db = getDb()
  const [payment] = await db
    .select()
    .from(feePayments)
    .where(and(eq(feePayments.schoolId, school.id), eq(feePayments.id, body.feePaymentId)))
    .limit(1)
  if (!payment) {
    throw new ApiError(404, "NOT_FOUND", "Payment order not found.")
  }
  if (payment.provider !== "razorpay") {
    throw new ApiError(400, "VALIDATION_ERROR", "This payment was not created with Razorpay.")
  }
  if (payment.status === "success") {
    return { payment, idempotent: true as const }
  }
  if (payment.providerOrderId && payment.providerOrderId !== body.razorpayOrderId) {
    throw new ApiError(400, "VALIDATION_ERROR", "Razorpay order id does not match.")
  }
  const config = await getProviderConfigForPayment(school.id, "razorpay")
  if (!config) {
    throw new ApiError(400, "PROVIDER_NOT_CONFIGURED", "Razorpay is not configured for this school.")
  }
  const adapter = getPaymentProviderAdapter("razorpay")
  if (!adapter.verifyClientPayment?.(config.secrets, {
    orderId: body.razorpayOrderId,
    paymentId: body.razorpayPaymentId,
    signature: body.razorpaySignature,
  })) {
    throw new ApiError(400, "CHECKSUM_INVALID", "Razorpay signature verification failed.")
  }
  const status = await adapter.fetchStatus(
    config.row.merchantId!,
    config.secrets,
    config.row.environment as "staging" | "production",
    body.razorpayPaymentId,
  )
  if (status.status !== "success") {
    throw new ApiError(400, "PAYMENT_NOT_CONFIRMED", "Razorpay payment could not be confirmed.")
  }
  const statusAmount =
    typeof status.raw.amount === "number"
      ? status.raw.amount
      : typeof status.raw.amount === "string"
        ? Number(status.raw.amount)
        : null
  if (statusAmount != null && statusAmount !== payment.amountPaise) {
    throw new ApiError(400, "AMOUNT_MISMATCH", "Razorpay captured amount does not match the order.")
  }
  const updated = await applyVerifiedPaymentSuccess(school, payment.id, {
    providerTransactionId: body.razorpayPaymentId,
    metadata: { razorpay: body, status: status.raw },
  })
  return { payment: updated, idempotent: false as const }
}

export async function handlePaytmCallback(school: ResolvedSchool, params: Record<string, string>) {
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
  const config = await getProviderConfigForPayment(school.id, (payment.provider ?? "paytm") as PaymentProviderId)
  if (!config) {
    throw new ApiError(400, "PROVIDER_NOT_CONFIGURED", "Paytm configuration was not found for this payment.")
  }
  const paymentProvider = (payment.provider ?? "paytm") as PaymentProviderId
  const adapter = getPaymentProviderAdapter(paymentProvider)
  if (!adapter.verifyCallbackChecksum(config.secrets, params)) {
    throw new ApiError(400, "CHECKSUM_INVALID", "Paytm callback checksum verification failed.")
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