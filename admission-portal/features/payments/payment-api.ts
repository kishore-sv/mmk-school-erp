import { schoolApi } from "@/lib/api"

import type { ApplicationOnlineCheckout } from "./checkout-types"

export async function initiateApplicationFeePayment(applicationId: string, idempotencyKey?: string) {
  return schoolApi<{
    reused: boolean
    paymentId: string
    checkout: ApplicationOnlineCheckout | null
  }>(`/admissions/applicant/applications/${applicationId}/payments/initiate`, {
    method: "POST",
    body: JSON.stringify({ idempotencyKey }),
  })
}

export async function confirmApplicationRazorpayPayment(body: {
  paymentId: string
  razorpayOrderId: string
  razorpayPaymentId: string
  razorpaySignature: string
}) {
  return schoolApi<{ payment: unknown; idempotent: boolean }>("/admissions/applicant/payments/razorpay/confirm", {
    method: "POST",
    body: JSON.stringify(body),
  })
}