import { createHmac } from "node:crypto"
import { expect, test } from "bun:test"

import { verifyRazorpayPaymentSignature, verifyRazorpayWebhookSignature } from "./razorpay"

test("razorpay payment signature verification", () => {
  const keySecret = "test_secret"
  const orderId = "order_abc"
  const paymentId = "pay_xyz"
  const signature = createHmac("sha256", keySecret).update(`${orderId}|${paymentId}`).digest("hex")
  expect(verifyRazorpayPaymentSignature({ orderId, paymentId, signature, keySecret })).toBe(true)
  expect(
    verifyRazorpayPaymentSignature({ orderId, paymentId, signature: "bad", keySecret }),
  ).toBe(false)
})

test("razorpay webhook signature verification", () => {
  const secret = "whsec_test"
  const body = JSON.stringify({ event: "payment.captured" })
  const signature = createHmac("sha256", secret).update(body).digest("hex")
  expect(verifyRazorpayWebhookSignature(body, signature, secret)).toBe(true)
  expect(verifyRazorpayWebhookSignature(body, "invalid", secret)).toBe(false)
})