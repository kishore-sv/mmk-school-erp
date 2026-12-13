import { createHash } from "node:crypto"
// @ts-expect-error paytmchecksum ships without TypeScript types
import PaytmChecksum from "paytmchecksum"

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
    const signature = await PaytmChecksum.generateSignature(txnBodyJson, secrets.merchantKey)
    const requestBody = `{"head":{"version":"v1","channelId":"WEB","signature":${JSON.stringify(signature)}},"body":${txnBodyJson}}`
    const initiatePath = `${baseHost(environment)}/theia/api/v1/initiateTransaction`
    const url = `${initiatePath}?mid=${encodeURIComponent(merchantId)}&orderId=${encodeURIComponent(input.internalOrderId)}`
    // #region agent log
    let initiateFetchError: string | null = null
    let response: Response
    try {
      response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: requestBody,
      })
    } catch (error) {
      initiateFetchError = error instanceof Error ? error.message : String(error)
      response = new Response(null, { status: 0 })
    }
    // #endregion
    const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>
    // #region agent log
    const resultBody = (payload.body as Record<string, unknown>) ?? payload
    const resultInfo = (resultBody.resultInfo as Record<string, unknown>) ?? {}
    fetch("http://127.0.0.1:7583/ingest/64e822e7-5ab6-4c30-9c15-e35a88406adc", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Debug-Session-Id": "d0cc37" },
      body: JSON.stringify({
        sessionId: "d0cc37",
        runId: "post-fix",
        hypothesisId: "A,B,C,E",
        location: "paytm.adapter.ts:initiatePayment",
        message: "Paytm initiateTransaction response",
        data: {
          environment,
          urlHost: new URL(url).host,
          httpStatus: response.status,
          fetchError: initiateFetchError,
          hasHeadSignature: true,
          hasTxnToken: Boolean(resultBody.txnToken),
          resultStatus: String(resultInfo.resultStatus ?? ""),
          resultCode: String(resultInfo.resultCode ?? ""),
          resultMsg: String(resultInfo.resultMsg ?? "").slice(0, 120),
        },
        timestamp: Date.now(),
      }),
    }).catch(() => {})
    // #endregion
    if (!response.ok || initiateFetchError) {
      return {
        providerOrderId: input.internalOrderId,
        raw: { error: "initiate_failed", payload, status: response.status, fetchError: initiateFetchError },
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
    const checksum = await PaytmChecksum.generateSignature(statusBodyJson, secrets.merchantKey)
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