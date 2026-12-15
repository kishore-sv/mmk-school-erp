import type { CreateOrderInput, CreateOrderResult, PaymentStatusResult, ProviderEnvironment } from "./types"

/** Shared contract for gateway adapters used by the ERP server. */
export type OnlinePaymentProvider = {
  id: string
  createOrder: (
    merchantId: string,
    secrets: { merchantKey: string; webhookSecret?: string },
    environment: ProviderEnvironment,
    input: CreateOrderInput & { callbackUrl: string; customerId: string },
  ) => Promise<CreateOrderResult & { clientToken?: string }>
  verifyClientPayment?: (secrets: { merchantKey: string }, input: { orderId: string; paymentId: string; signature: string }) => boolean
  fetchPaymentStatus: (
    merchantId: string,
    secrets: { merchantKey: string },
    environment: ProviderEnvironment,
    providerOrderOrPaymentId: string,
  ) => Promise<PaymentStatusResult>
}