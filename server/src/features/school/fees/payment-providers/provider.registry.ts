import { createRequire } from "node:module"

import type { PaymentProviderAdapter, PaymentProviderId } from "./provider.types"

const require = createRequire(import.meta.url)

type AdapterState = { kind: "loaded"; adapter: PaymentProviderAdapter } | { kind: "failed"; error: unknown }

const adapterState = new Map<PaymentProviderId, AdapterState>()

const moduleByProvider: Partial<Record<PaymentProviderId, string>> = {
  paytm: "./paytm.adapter",
  razorpay: "./razorpay.adapter",
}

const exportNameByProvider: Partial<Record<PaymentProviderId, string>> = {
  paytm: "paytmAdapter",
  razorpay: "razorpayAdapter",
}

function loadAdapter(provider: PaymentProviderId): PaymentProviderAdapter | null {
  const cached = adapterState.get(provider)
  if (cached?.kind === "loaded") {
    return cached.adapter
  }
  if (cached?.kind === "failed") {
    return null
  }

  const modulePath = moduleByProvider[provider]
  if (!modulePath) {
    adapterState.set(provider, { kind: "failed", error: new Error("No adapter module configured") })
    return null
  }

  try {
    const mod = require(modulePath) as Record<string, PaymentProviderAdapter | undefined>
    const exportName = exportNameByProvider[provider] ?? `${provider}Adapter`
    const adapter = mod[exportName]
    if (!adapter || adapter.id !== provider) {
      throw new Error(`Adapter export missing or mismatched for provider ${provider}`)
    }
    adapterState.set(provider, { kind: "loaded", adapter })
    return adapter
  } catch (error) {
    console.error(`[fees] Payment provider "${provider}" failed to load; online payments for this provider are disabled.`, error)
    adapterState.set(provider, { kind: "failed", error })
    return null
  }
}

export function getPaymentProviderAdapter(provider: PaymentProviderId): PaymentProviderAdapter {
  const adapter = loadAdapter(provider)
  if (!adapter) {
    const failed = adapterState.get(provider)
    if (failed?.kind === "failed") {
      throw new Error(`Payment provider unavailable: ${provider}`)
    }
    throw new Error(`Unsupported payment provider: ${provider}`)
  }
  return adapter
}

export function isPaymentProviderAvailable(provider: PaymentProviderId): boolean {
  return loadAdapter(provider) !== null
}