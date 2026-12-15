import { randomUUID } from "node:crypto"

import { and, eq } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  admissionApplicationPayments,
  admissionApplications,
  admissionCycles,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { getPaymentProviderAdapter } from "../fees/payment-providers/provider.registry"
import {
  getProviderConfigForPayment,
  requireActiveOnlinePaymentProvider,
} from "../fees/payment-providers/payment-providers.service"
import type { PaymentProviderId } from "../fees/payment-providers/provider.types"
import { emailParentAboutApplication } from "./admission-notifications.service"
import { insertApplicationEvent } from "./admissions.shared"

function parseCallbackAmountPaise(params: Record<string, unknown>): number | null {
  const raw = params.TXNAMOUNT ?? params.txnAmount
  if (raw == null || raw === "") {
    return null
  }
  const inr = Number(String(raw))
  if (!Number.isFinite(inr)) {
    return null
  }
  return Math.round(inr * 100)
}

export async function markApplicationPaymentFailed(
  school: ResolvedSchool,
  paymentId: string,
  providerPayload: Record<string, unknown>,
) {
  const db = getDb()
  const [payment] = await db
    .select()
    .from(admissionApplicationPayments)
    .where(and(eq(admissionApplicationPayments.schoolId, school.id), eq(admissionApplicationPayments.id, paymentId)))
    .limit(1)
  if (!payment) {
    throw new ApiError(404, "NOT_FOUND", "Payment not found.")
  }
  if (payment.status === "success") {
    return payment
  }

  await db.transaction(async (tx) => {
    await tx
      .update(admissionApplicationPayments)
      .set({
        status: "failed",
        metadata: { ...(payment.metadata as object), providerPayload },
        updatedAt: new Date(),
      })
      .where(eq(admissionApplicationPayments.id, payment.id))

    const [app] = await tx
      .select({ id: admissionApplications.id, status: admissionApplications.status, paymentStatus: admissionApplications.paymentStatus })
      .from(admissionApplications)
      .where(eq(admissionApplications.id, payment.applicationId))
      .limit(1)
    if (app && app.status === "draft" && app.paymentStatus !== "paid") {
      await tx
        .update(admissionApplications)
        .set({ paymentStatus: "failed", updatedAt: new Date() })
        .where(eq(admissionApplications.id, payment.applicationId))
    }
  })

  return payment
}

export async function handleAdmissionPaytmCallback(school: ResolvedSchool, params: Record<string, string>) {
  const orderId = params.ORDERID ?? params.orderId
  if (!orderId || !orderId.startsWith("ADM-")) {
    throw new ApiError(400, "VALIDATION_ERROR", "Invalid admission payment order.")
  }
  const db = getDb()
  const [payment] = await db
    .select()
    .from(admissionApplicationPayments)
    .where(
      and(eq(admissionApplicationPayments.schoolId, school.id), eq(admissionApplicationPayments.internalOrderId, orderId)),
    )
    .limit(1)
  if (!payment) {
    throw new ApiError(404, "NOT_FOUND", "Payment order not found.")
  }
  const provider = (payment.provider ?? "paytm") as PaymentProviderId
  const config = await getProviderConfigForPayment(school.id, provider)
  if (!config) {
    throw new ApiError(400, "PROVIDER_NOT_CONFIGURED", "Payment gateway configuration was not found.")
  }
  const adapter = getPaymentProviderAdapter(provider)
  if (!adapter.verifyCallbackChecksum(config.secrets, params)) {
    throw new ApiError(400, "CHECKSUM_INVALID", "Paytm callback checksum verification failed.")
  }
  if (payment.status === "success") {
    return { payment, idempotent: true as const }
  }

  const statusText = (params.STATUS ?? params.status ?? "").toUpperCase()
  if (statusText !== "TXN_SUCCESS") {
    await markApplicationPaymentFailed(school, payment.id, params)
    return { payment: { ...payment, status: "failed" as const }, idempotent: false as const }
  }

  const callbackPaise = parseCallbackAmountPaise(params)
  if (callbackPaise != null && callbackPaise !== payment.amountPaise) {
    throw new ApiError(400, "AMOUNT_MISMATCH", "Paytm callback amount does not match the application fee.")
  }

  const status = await adapter.fetchStatus(
    config.row.merchantId!,
    config.secrets,
    config.row.environment as "staging" | "production",
    orderId,
  )
  if (status.status !== "success") {
    await markApplicationPaymentFailed(school, payment.id, { callback: params, status: status.raw })
    throw new ApiError(400, "PAYMENT_NOT_CONFIRMED", "Paytm transaction could not be confirmed.")
  }

  const confirmed = await markApplicationPaymentSuccess(school, orderId, { callback: params, status: status.raw })
  return { payment: confirmed, idempotent: false as const }
}

export async function initiateApplicationPayment(
  school: ResolvedSchool,
  applicantAccountId: string,
  applicationId: string,
  callbackBaseUrl: string,
  idempotencyKey?: string,
) {
  const db = getDb()
  const [app] = await db
    .select()
    .from(admissionApplications)
    .where(and(eq(admissionApplications.id, applicationId), eq(admissionApplications.schoolId, school.id)))
    .limit(1)
  if (!app || app.applicantAccountId !== applicantAccountId) {
    throw new ApiError(404, "NOT_FOUND", "Application not found.")
  }
  if (app.status !== "draft") {
    throw new ApiError(409, "INVALID_STATE", "Payment can only be initiated for draft applications.")
  }
  if (app.paymentStatus === "paid") {
    throw new ApiError(409, "INVALID_STATE", "This application fee has already been paid.")
  }
  const amountPaise = app.applicationFeeAmountPaise
  if (!amountPaise || amountPaise <= 0 || app.paymentStatus === "not_required") {
    throw new ApiError(400, "VALIDATION_ERROR", "No application fee is due for this application.")
  }

  if (idempotencyKey) {
    const [existing] = await db
      .select()
      .from(admissionApplicationPayments)
      .where(
        and(eq(admissionApplicationPayments.schoolId, school.id), eq(admissionApplicationPayments.idempotencyKey, idempotencyKey)),
      )
      .limit(1)
    if (existing?.status === "success") {
      return { reused: true, paymentId: existing.id, checkout: null }
    }
  }

  const [pendingSuccess] = await db
    .select()
    .from(admissionApplicationPayments)
    .where(
      and(
        eq(admissionApplicationPayments.applicationId, applicationId),
        eq(admissionApplicationPayments.schoolId, school.id),
        eq(admissionApplicationPayments.status, "success"),
      ),
    )
    .limit(1)
  if (pendingSuccess) {
    throw new ApiError(409, "INVALID_STATE", "This application fee has already been paid.")
  }

  const config = await requireActiveOnlinePaymentProvider(school.id)
  const provider = config.provider
  const internalOrderId = `ADM-${randomUUID()}`
  const adapter = getPaymentProviderAdapter(provider)
  const callbackPath =
    provider === "paytm"
      ? "/v1/school/admissions/applicant/payments/webhooks/paytm/callback"
      : "/v1/school/admissions/applicant/payments/webhooks/razorpay/callback"
  const initiate = await adapter.initiatePayment(
    config.row.merchantId!,
    config.secrets,
    config.row.environment as "staging" | "production",
    {
      schoolId: school.id,
      internalOrderId,
      amountPaise,
      studentId: applicationId,
      callbackUrl: `${callbackBaseUrl}${callbackPath}`,
    },
  )

  const [payment] = await db
    .insert(admissionApplicationPayments)
    .values({
      schoolId: school.id,
      applicationId,
      applicantAccountId,
      amountPaise,
      status: "initiated",
      provider,
      internalOrderId,
      providerOrderId: initiate.providerOrderId,
      idempotencyKey: idempotencyKey ?? null,
      metadata: initiate.raw,
    })
    .returning()

  await db
    .update(admissionApplications)
    .set({ paymentStatus: "pending", paymentTransactionRef: internalOrderId, updatedAt: new Date() })
    .where(eq(admissionApplications.id, applicationId))

  const amountInr = (amountPaise / 100).toFixed(2)
  return {
    reused: false,
    paymentId: payment!.id,
    checkout:
      provider === "paytm" && initiate.providerTransactionToken && config.row.merchantId
        ? {
            provider: "paytm" as const,
            mid: config.row.merchantId,
            orderId: internalOrderId,
            txnToken: initiate.providerTransactionToken,
            amountInr,
            environment: config.row.environment as "staging" | "production",
          }
        : provider === "razorpay" && config.row.merchantId
          ? {
              provider: "razorpay" as const,
              keyId: config.row.merchantId,
              razorpayOrderId: initiate.providerOrderId,
              internalOrderId,
              amountPaise,
              paymentId: payment!.id,
              schoolName: school.name,
              environment: config.row.environment as "staging" | "production",
            }
          : null,
  }
}

export async function markApplicationPaymentSuccess(
  school: ResolvedSchool,
  internalOrderId: string,
  providerPayload: Record<string, unknown>,
) {
  const db = getDb()
  const [payment] = await db
    .select()
    .from(admissionApplicationPayments)
    .where(
      and(eq(admissionApplicationPayments.schoolId, school.id), eq(admissionApplicationPayments.internalOrderId, internalOrderId)),
    )
    .limit(1)
  if (!payment) {
    throw new ApiError(404, "NOT_FOUND", "Payment not found.")
  }
  if (payment.status === "success") {
    return payment
  }

  const callbackPaise = parseCallbackAmountPaise(providerPayload)
  if (callbackPaise != null && callbackPaise !== payment.amountPaise) {
    throw new ApiError(400, "AMOUNT_MISMATCH", "Confirmed payment amount does not match the application fee.")
  }

  await db.transaction(async (tx) => {
    await tx
      .update(admissionApplicationPayments)
      .set({
        status: "success",
        paidAt: new Date(),
        metadata: { ...(payment.metadata as object), providerPayload },
        updatedAt: new Date(),
      })
      .where(eq(admissionApplicationPayments.id, payment.id))

    await tx
      .update(admissionApplications)
      .set({
        paymentStatus: "paid",
        paidAt: new Date(),
        paymentTransactionRef: internalOrderId,
        updatedAt: new Date(),
      })
      .where(eq(admissionApplications.id, payment.applicationId))

    await insertApplicationEvent(tx, {
      applicationId: payment.applicationId,
      schoolId: school.id,
      kind: "payment_completed",
      summary: "Application fee payment completed.",
      visibility: "parent_visible",
      actorKind: "system",
    })
  })

  const [app] = await db
    .select()
    .from(admissionApplications)
    .where(eq(admissionApplications.id, payment.applicationId))
    .limit(1)
  if (app?.parentEmail) {
    await emailParentAboutApplication({
      school,
      to: app.parentEmail,
      subject: `${school.name}: application fee received`,
      text: `We received your application fee for ${app.applicationNumber}.`,
      html: `<p>We received your application fee for <strong>${app.applicationNumber}</strong>.</p>`,
      jobType: "admission.application.payment_success",
      idempotencyKey: `admission-fee-paid:${payment.id}`,
    })
  }

  return payment
}

export async function confirmRazorpayApplicationPayment(
  school: ResolvedSchool,
  applicantAccountId: string,
  body: {
    paymentId: string
    razorpayOrderId: string
    razorpayPaymentId: string
    razorpaySignature: string
  },
) {
  const db = getDb()
  const [payment] = await db
    .select()
    .from(admissionApplicationPayments)
    .where(
      and(
        eq(admissionApplicationPayments.schoolId, school.id),
        eq(admissionApplicationPayments.id, body.paymentId),
        eq(admissionApplicationPayments.applicantAccountId, applicantAccountId),
      ),
    )
    .limit(1)
  if (!payment) {
    throw new ApiError(404, "NOT_FOUND", "Payment order not found.")
  }
  if (payment.status === "success") {
    return { payment, idempotent: true as const }
  }
  if (payment.provider !== "razorpay") {
    throw new ApiError(400, "VALIDATION_ERROR", "This payment was not created with Razorpay.")
  }
  if (payment.providerOrderId && payment.providerOrderId !== body.razorpayOrderId) {
    throw new ApiError(400, "VALIDATION_ERROR", "Razorpay order id does not match.")
  }

  const config = await getProviderConfigForPayment(school.id, "razorpay")
  if (!config) {
    throw new ApiError(400, "PROVIDER_NOT_CONFIGURED", "Razorpay is not configured for this school.")
  }
  const adapter = getPaymentProviderAdapter("razorpay")
  if (
    !adapter.verifyClientPayment?.(config.secrets, {
      orderId: body.razorpayOrderId,
      paymentId: body.razorpayPaymentId,
      signature: body.razorpaySignature,
    })
  ) {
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
    throw new ApiError(400, "AMOUNT_MISMATCH", "Razorpay captured amount does not match the application fee.")
  }

  const updated = await markApplicationPaymentSuccess(school, payment.internalOrderId, {
    razorpay: body,
    status: status.raw,
  })
  return { payment: updated, idempotent: false as const }
}

export function resolveApplicationFeePaise(
  cycle: typeof admissionCycles.$inferSelect | null,
  gradeId: string,
): { amountPaise: number | null; required: boolean } {
  if (!cycle?.applicationFeeEnabled) {
    return { amountPaise: null, required: false }
  }
  const overrides = (cycle.gradeFeeOverrides as Record<string, number> | null) ?? {}
  const amountPaise = overrides[gradeId] ?? cycle.defaultApplicationFeePaise ?? null
  return { amountPaise, required: true }
}