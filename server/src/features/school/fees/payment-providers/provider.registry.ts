import type { PaymentProviderAdapter, PaymentProviderId } from "./provider.types"
import { paytmAdapter } from "./paytm.adapter"

const adapters = new Map<PaymentProviderId, PaymentProviderAdapter>([["paytm", paytmAdapter]])

export function getPaymentProviderAdapter(provider: PaymentProviderId): PaymentProviderAdapter {
  const adapter = adapters.get(provider)
  if (!adapter) {
    throw new Error(`Unsupported payment provider: ${provider}`)
  }
  return adapter
}