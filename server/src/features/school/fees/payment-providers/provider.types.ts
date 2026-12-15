export type PaymentProviderId = "paytm" | "phonepe" | "cashfree" | "razorpay"

export type ProviderEnvironment = "staging" | "production"

export type ProviderSecrets = {
  /** Paytm merchant key or Razorpay key secret */
  merchantKey: string
  websiteName?: string
  webhookSecret?: string
}

export type InitiatePaymentInput = {
  schoolId: string
  internalOrderId: string
  amountPaise: number
  studentId: string
  callbackUrl: string
  customerEmail?: string
  customerPhone?: string
}

export type InitiatePaymentResult = {
  providerOrderId: string
  providerTransactionToken?: string
  redirectUrl?: string
  raw: Record<string, unknown>
}

export type PaymentStatusResult = {
  status: "success" | "failed" | "pending"
  providerTransactionId?: string
  raw: Record<string, unknown>
}

export type PaymentProviderAdapter = {
  id: PaymentProviderId
  verifyClientPayment?: (
    secrets: ProviderSecrets,
    input: { orderId: string; paymentId: string; signature: string },
  ) => boolean
  initiatePayment: (
    merchantId: string,
    secrets: ProviderSecrets,
    environment: ProviderEnvironment,
    input: InitiatePaymentInput,
  ) => Promise<InitiatePaymentResult>
  verifyCallbackChecksum: (
    secrets: ProviderSecrets,
    params: Record<string, string>,
  ) => boolean
  fetchStatus: (
    merchantId: string,
    secrets: ProviderSecrets,
    environment: ProviderEnvironment,
    providerOrderId: string,
  ) => Promise<PaymentStatusResult>
}