import { createHash } from "node:crypto"

import { generatePaytmSignature } from "./paytm-checksum"
import type {
  InitiatePaymentInput,
  InitiatePaymentResult,
  PaymentProviderAdapter,
  PaymentStatusResult,
  ProviderEnvironment,
  ProviderSecrets,
} from "./provider.types"

function baseHost(environment: ProviderEnvironment) {
  return environment === "production"
    ? "https://secure.paytmpayments.com"
    : "https://securestage.paytmpayments.com"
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
    const txnBody = {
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
    const txnBodyJson = JSON.stringify(txnBody)
    const signature = await generatePaytmSignature(txnBodyJson, secrets.merchantKey)
    const requestBody = `{"head":{"version":"v1","channelId":"WEB","signature":${JSON.stringify(signature)}},"body":${txnBodyJson}}`
    const initiatePath = `${baseHost(environment)}/theia/api/v1/initiateTransaction`
    const url = `${initiatePath}?mid=${encodeURIComponent(merchantId)}&orderId=${encodeURIComponent(input.internalOrderId)}`
    let response: Response
    try {
      response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: requestBody,
      })
    } catch (error) {
      const fetchError = error instanceof Error ? error.message : String(error)
      return {
        providerOrderId: input.internalOrderId,
        raw: { error: "initiate_failed", status: 0, fetchError },
      }
    }
    const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>
    const resultBody = (payload.body as Record<string, unknown>) ?? payload
    if (!response.ok) {
      return {
        providerOrderId: input.internalOrderId,
        raw: { error: "initiate_failed", payload, status: response.status },
      }
    }
    const result = resultBody
    return {
      providerOrderId: input.internalOrderId,
      providerTransactionToken: String(result.txnToken ?? ""),
      redirectUrl: undefined,
      raw: payload,
    }
  },
  async fetchStatus(merchantId, secrets, environment, providerOrderId): Promise<PaymentStatusResult> {
    const statusBody = { mid: merchantId, orderId: providerOrderId }
    const statusBodyJson = JSON.stringify(statusBody)
    const checksum = await generatePaytmSignature(statusBodyJson, secrets.merchantKey)
    const url = `${baseHost(environment)}/v3/order/status`
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-mid": merchantId,
        "x-checksum": checksum,
      },
      body: statusBodyJson,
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