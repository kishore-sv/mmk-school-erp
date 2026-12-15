export type PaytmCheckoutPayload = {
  provider: "paytm"
  mid: string
  orderId: string
  txnToken: string
  amountInr: string
  environment: "staging" | "production"
}

export type RazorpayCheckoutPayload = {
  provider: "razorpay"
  keyId: string
  razorpayOrderId: string
  internalOrderId: string
  amountPaise: number
  paymentId: string
  schoolName: string
  environment: "staging" | "production"
}

export type OnlineCheckoutPayload = PaytmCheckoutPayload | RazorpayCheckoutPayload

export function isOnlineCheckoutReady(checkout: OnlineCheckoutPayload | null | undefined): checkout is OnlineCheckoutPayload {
  if (!checkout) {
    return false
  }
  if (checkout.provider === "paytm") {
    return Boolean(checkout.mid && checkout.orderId && checkout.txnToken)
  }
  return Boolean(checkout.keyId && checkout.razorpayOrderId && checkout.paymentId)
}