import {
  createRazorpayOrder,
  fetchRazorpayPayment,
  verifyRazorpayPaymentSignature,
} from "@mmk/payment"

import type {
  InitiatePaymentInput,
  InitiatePaymentResult,
  PaymentProviderAdapter,
  PaymentStatusResult,
  ProviderEnvironment,
  ProviderSecrets,
} from "./provider.types"

export const razorpayAdapter: PaymentProviderAdapter = {
  id: "razorpay",
  verifyCallbackChecksum() {
    return false
  },
  verifyClientPayment(secrets, input) {
    return verifyRazorpayPaymentSignature({
      orderId: input.orderId,
      paymentId: input.paymentId,
      signature: input.signature,
      keySecret: secrets.merchantKey,
    })
  },
  async initiatePayment(merchantId, secrets, environment, input): Promise<InitiatePaymentResult> {
    const result = await createRazorpayOrder(merchantId, secrets.merchantKey, environment, {
      amountPaise: input.amountPaise,
      currency: "INR",
      receipt: input.internalOrderId,
      notes: { schoolId: input.schoolId, studentId: input.studentId },
    })
    if (!result.providerOrderId) {
      return {
        providerOrderId: input.internalOrderId,
        raw: result.raw,
      }
    }
    return {
      providerOrderId: result.providerOrderId,
      raw: result.raw,
    }
  },
  async fetchStatus(
    merchantId: string,
    secrets: ProviderSecrets,
    environment: ProviderEnvironment,
    providerOrderOrPaymentId: string,
  ): Promise<PaymentStatusResult> {
    const paymentId = providerOrderOrPaymentId.startsWith("pay_")
      ? providerOrderOrPaymentId
      : providerOrderOrPaymentId
    const status = await fetchRazorpayPayment(merchantId, secrets.merchantKey, environment, paymentId)
    const normalized: PaymentStatusResult =
      status.status === "authorized" || status.status === "pending"
        ? { status: "pending", providerTransactionId: status.providerTransactionId, raw: status.raw }
        : status.status === "success"
          ? { status: "success", providerTransactionId: status.providerTransactionId, raw: status.raw }
          : { status: "failed", providerTransactionId: status.providerTransactionId, raw: status.raw }
    return normalized
  },
}