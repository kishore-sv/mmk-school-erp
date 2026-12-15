import { verifyRazorpayWebhookSignature } from "@mmk/payment"
import { and, eq } from "drizzle-orm"

import { getDb } from "../../../../db"
import { feePayments } from "../../../../db/schema"
import type { ResolvedSchool } from "../../../../middleware/tenant-host"
import { ApiError } from "../../../platform/errors"
import { getProviderConfigForPayment } from "./payment-providers.service"
import { applyVerifiedPaymentSuccess } from "./payment-success"
import { recordPaymentWebhookEvent } from "./payment-webhook-events.service"
import { getPaymentProviderAdapter } from "./provider.registry"

type RazorpayWebhookBody = {
  event?: string
  payload?: {
    payment?: { entity?: Record<string, unknown> }
    refund?: { entity?: Record<string, unknown> }
  }
}

export async function handleRazorpayFeeWebhook(school: ResolvedSchool, rawBody: Buffer, signature: string) {
  const config = await getProviderConfigForPayment(school.id, "razorpay")
  if (!config?.secrets.webhookSecret) {
    throw new ApiError(400, "NOT_CONFIGURED", "Razorpay webhook secret is not configured.")
  }
  if (!verifyRazorpayWebhookSignature(rawBody, signature, config.secrets.webhookSecret)) {
    throw new ApiError(400, "CHECKSUM_INVALID", "Razorpay webhook signature verification failed.")
  }
  const body = JSON.parse(rawBody.toString("utf8")) as RazorpayWebhookBody
  const eventId =
    typeof (body as { id?: string }).id === "string"
      ? (body as { id: string }).id
      : `${body.event ?? "unknown"}-${signature.slice(0, 16)}`
  const recorded = await recordPaymentWebhookEvent({
    schoolId: school.id,
    provider: "razorpay",
    providerEventId: eventId,
    eventType: body.event ?? null,
    payload: body,
  })
  if (recorded.duplicate) {
    return { ok: true, idempotent: true }
  }

  const event = body.event ?? ""
  const paymentEntity = body.payload?.payment?.entity
  if (!paymentEntity || typeof paymentEntity !== "object") {
    return { ok: true, ignored: true }
  }
  const razorpayOrderId = typeof paymentEntity.order_id === "string" ? paymentEntity.order_id : null
  const razorpayPaymentId = typeof paymentEntity.id === "string" ? paymentEntity.id : null
  if (!razorpayOrderId || !razorpayPaymentId) {
    return { ok: true, ignored: true }
  }

  const db = getDb()
  const [payment] = await db
    .select()
    .from(feePayments)
    .where(
      and(
        eq(feePayments.schoolId, school.id),
        eq(feePayments.provider, "razorpay"),
        eq(feePayments.providerOrderId, razorpayOrderId),
      ),
    )
    .limit(1)
  if (!payment) {
    const [byInternal] = await db
      .select()
      .from(feePayments)
      .where(and(eq(feePayments.schoolId, school.id), eq(feePayments.internalOrderId, razorpayOrderId)))
      .limit(1)
    if (!byInternal) {
      return { ok: true, ignored: true }
    }
    if (byInternal.status === "success") {
      return { ok: true, idempotent: true }
    }
    if (event === "payment.failed") {
      await db
        .update(feePayments)
        .set({ status: "failed", metadata: body, updatedAt: new Date() })
        .where(eq(feePayments.id, byInternal.id))
      return { ok: true }
    }
    if (event !== "payment.captured" && event !== "order.paid") {
      return { ok: true, ignored: true }
    }
    const adapter = getPaymentProviderAdapter("razorpay")
    const status = await adapter.fetchStatus(
      config.row.merchantId!,
      config.secrets,
      config.row.environment as "staging" | "production",
      razorpayPaymentId,
    )
    if (status.status !== "success") {
      return { ok: true, pending: true }
    }
    await applyVerifiedPaymentSuccess(school, byInternal.id, {
      providerTransactionId: razorpayPaymentId,
      metadata: { webhook: body, status: status.raw },
    })
    return { ok: true }
  }

  if (payment.status === "success") {
    return { ok: true, idempotent: true }
  }
  if (event === "payment.failed") {
    await db
      .update(feePayments)
      .set({ status: "failed", metadata: body, updatedAt: new Date() })
      .where(eq(feePayments.id, payment.id))
    return { ok: true }
  }
  if (event !== "payment.captured" && event !== "order.paid") {
    return { ok: true, ignored: true }
  }
  const adapter = getPaymentProviderAdapter("razorpay")
  const status = await adapter.fetchStatus(
    config.row.merchantId!,
    config.secrets,
    config.row.environment as "staging" | "production",
    razorpayPaymentId,
  )
  if (status.status !== "success") {
    return { ok: true, pending: true }
  }
  await applyVerifiedPaymentSuccess(school, payment.id, {
    providerTransactionId: razorpayPaymentId,
    metadata: { webhook: body, status: status.raw },
  })
  return { ok: true }
}