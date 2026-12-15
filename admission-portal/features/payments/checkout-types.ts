export type PaytmCheckoutSession = {
  provider: "paytm"
  mid: string
  orderId: string
  txnToken: string
  amountInr: string
  environment: "staging" | "production"
}

export type RazorpayCheckoutSession = {
  provider: "razorpay"
  keyId: string
  razorpayOrderId: string
  internalOrderId: string
  amountPaise: number
  paymentId: string
  schoolName: string
  environment: "staging" | "production"
}

export type ApplicationOnlineCheckout = PaytmCheckoutSession | RazorpayCheckoutSession

export function isApplicationCheckoutReady(
  checkout: ApplicationOnlineCheckout | null | undefined,
): checkout is ApplicationOnlineCheckout {
  if (!checkout) {
    return false
  }
  if (checkout.provider === "paytm") {
    return Boolean(checkout.mid && checkout.orderId && checkout.txnToken)
  }
  return Boolean(checkout.keyId && checkout.razorpayOrderId && checkout.paymentId)
}