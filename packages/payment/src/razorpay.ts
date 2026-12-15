import { createHmac, timingSafeEqual } from "node:crypto"

import type { CreateOrderInput, CreateOrderResult, PaymentStatusResult, ProviderEnvironment } from "./types"

function apiBase(_environment: ProviderEnvironment) {
  return "https://api.razorpay.com"
}

function basicAuth(keyId: string, keySecret: string) {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`
}

function safeEqualHex(a: string, b: string): boolean {
  try {
    const aBuf = Buffer.from(a, "utf8")
    const bBuf = Buffer.from(b, "utf8")
    if (aBuf.length !== bBuf.length) {
      return false
    }
    return timingSafeEqual(aBuf, bBuf)
  } catch {
    return false
  }
}

export function verifyRazorpayPaymentSignature(input: {
  orderId: string
  paymentId: string
  signature: string
  keySecret: string
}): boolean {
  const expected = createHmac("sha256", input.keySecret)
    .update(`${input.orderId}|${input.paymentId}`)
    .digest("hex")
  return safeEqualHex(expected, input.signature)
}

export function verifyRazorpayWebhookSignature(rawBody: string | Buffer, signature: string, webhookSecret: string): boolean {
  const expected = createHmac("sha256", webhookSecret).update(rawBody).digest("hex")
  return safeEqualHex(expected, signature)
}

export async function createRazorpayOrder(
  keyId: string,
  keySecret: string,
  environment: ProviderEnvironment,
  input: CreateOrderInput,
): Promise<CreateOrderResult> {
  const url = `${apiBase(environment)}/v1/orders`
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: basicAuth(keyId, keySecret),
    },
    body: JSON.stringify({
      amount: input.amountPaise,
      currency: input.currency,
      receipt: input.receipt,
      notes: input.notes,
    }),
  })
  const raw = (await response.json().catch(() => ({}))) as Record<string, unknown>
  if (!response.ok) {
    return { providerOrderId: "", raw: { error: "order_create_failed", status: response.status, ...raw } }
  }
  const id = typeof raw.id === "string" ? raw.id : ""
  return { providerOrderId: id, raw }
}

export async function fetchRazorpayPayment(
  keyId: string,
  keySecret: string,
  environment: ProviderEnvironment,
  paymentId: string,
): Promise<PaymentStatusResult> {
  const url = `${apiBase(environment)}/v1/payments/${encodeURIComponent(paymentId)}`
  const response = await fetch(url, {
    headers: { authorization: basicAuth(keyId, keySecret) },
  })
  const raw = (await response.json().catch(() => ({}))) as Record<string, unknown>
  if (!response.ok) {
    return { status: "failed", raw: { error: "payment_fetch_failed", status: response.status, ...raw } }
  }
  const status = String(raw.status ?? "")
  const orderId = typeof raw.order_id === "string" ? raw.order_id : undefined
  const normalized: PaymentStatusResult["status"] =
    status === "captured" ? "success" : status === "authorized" ? "authorized" : status === "failed" ? "failed" : "pending"
  return {
    status: normalized,
    providerTransactionId: typeof raw.id === "string" ? raw.id : paymentId,
    raw: { ...raw, order_id: orderId },
  }
}