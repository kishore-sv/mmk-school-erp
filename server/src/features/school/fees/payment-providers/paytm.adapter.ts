import { createHash } from "node:crypto"

import type {
  InitiatePaymentInput,
  InitiatePaymentResult,
  PaymentProviderAdapter,
  PaymentStatusResult,
  ProviderEnvironment,
  ProviderSecrets,
} from "./provider.types"

const STAGING_INITIATE = "https://securegw-stage.paytm.in/theia/api/v1/initiateTransaction"
const STAGING_STATUS = "https://securegw-stage.paytm.in/v3/order/status"

function baseHost(environment: ProviderEnvironment) {
  return environment === "production" ? "https://securegw.paytm.in" : "https://securegw-stage.paytm.in"
}

export function buildPaytmChecksum(params: Record<string, string>, merchantKey: string): string {
  const payload = Object.keys(params)
    .filter((key) => key !== "CHECKSUMHASH")
    .sort()
    .map((key) => (params[key] ?? "").trim())
    .join("|")
  return createHash("sha256").update(`${payload}|${merchantKey}`).digest("hex")
}

export function verifyPaytmChecksum(params: Record<string, string>, merchantKey: string): boolean {
  const incoming = params.CHECKSUMHASH ?? params.checksumhash
  if (!incoming) {
    return false
  }
  const expected = buildPaytmChecksum(params, merchantKey)
  return expected === incoming
}

export const paytmAdapter: PaymentProviderAdapter = {
  id: "paytm",
  verifyCallbackChecksum(secrets, params) {
    return verifyPaytmChecksum(params, secrets.merchantKey)
  },
  async initiatePayment(merchantId, secrets, environment, input): Promise<InitiatePaymentResult> {
    const amountInr = (input.amountPaise / 100).toFixed(2)
    const body = {
      requestType: "Payment",
      mid: merchantId,
      websiteName: secrets.websiteName ?? "WEBSTAGING",
      orderId: input.internalOrderId,
      callbackUrl: input.callbackUrl,
      txnAmount: { value: amountInr, currency: "INR" },
      userInfo: {
        custId: input.studentId,
      },
    }
    const url = environment === "production" ? `${baseHost("production")}/theia/api/v1/initiateTransaction` : STAGING_INITIATE
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    })
  const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>
    if (!response.ok) {
      return {
        providerOrderId: input.internalOrderId,
        raw: { error: "initiate_failed", payload, status: response.status },
      }
    }
    const result = (payload.body as Record<string, unknown>) ?? payload
    return {
      providerOrderId: input.internalOrderId,
      providerTransactionToken: String(result.txnToken ?? ""),
      redirectUrl: undefined,
      raw: payload,
    }
  },
  async fetchStatus(merchantId, secrets, environment, providerOrderId): Promise<PaymentStatusResult> {
    const url = environment === "production" ? `${baseHost("production")}/v3/order/status` : STAGING_STATUS
    const body = { mid: merchantId, orderId: providerOrderId }
    const checksum = buildPaytmChecksum(
      { mid: merchantId, orderId: providerOrderId },
      secrets.merchantKey,
    )
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-mid": merchantId,
        "x-checksum": checksum,
      },
      body: JSON.stringify(body),
    })
    const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>
    const result = (payload.body as Record<string, unknown>) ?? payload
    const resultStatus = String(result.resultInfo ? (result.resultInfo as Record<string, unknown>).resultStatus : "")
      .toUpperCase()
    let status: PaymentStatusResult["status"] = "pending"
    if (resultStatus === "TXN_SUCCESS") {
      status = "success"
    } else if (resultStatus === "TXN_FAILURE") {
      status = "failed"
    }
    return {
      status,
      providerTransactionId: String(result.txnId ?? ""),
      raw: payload,
    }
  },
}