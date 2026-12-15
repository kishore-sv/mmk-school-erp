export type PaymentProviderId = "paytm" | "razorpay"

export type ProviderEnvironment = "staging" | "production"

export type NormalizedPaymentStatus = "success" | "failed" | "pending" | "authorized"

export type CreateOrderInput = {
  amountPaise: number
  currency: "INR"
  receipt: string
  notes?: Record<string, string>
}

export type CreateOrderResult = {
  providerOrderId: string
  raw: Record<string, unknown>
}

export type PaymentStatusResult = {
  status: NormalizedPaymentStatus
  providerTransactionId?: string
  raw: Record<string, unknown>
}