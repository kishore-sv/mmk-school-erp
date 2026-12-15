import type { RazorpayCheckoutSession } from "@/lib/fees/api"

type RazorpaySuccessResponse = {
  razorpay_payment_id: string
  razorpay_order_id: string
  razorpay_signature: string
}

type RazorpayConstructor = new (options: Record<string, unknown>) => {
  open: () => void
  on: (event: string, handler: () => void) => void
}

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor
  }
}

function scriptUrl(): string {
  return "https://checkout.razorpay.com/v1/checkout.js"
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`)
    if (existing) {
      resolve()
      return
    }
    const script = document.createElement("script")
    script.src = src
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error("Razorpay checkout could not be loaded."))
    document.body.appendChild(script)
  })
}

export async function launchRazorpayCheckout(
  session: RazorpayCheckoutSession,
  handlers: {
    onComplete: (response: RazorpaySuccessResponse) => void | Promise<void>
    onDismiss?: () => void
  },
): Promise<void> {
  await loadScript(scriptUrl())
  const Razorpay = window.Razorpay
  if (!Razorpay) {
    throw new Error("Razorpay checkout is unavailable in this browser.")
  }
  const instance = new Razorpay({
    key: session.keyId,
    amount: session.amountPaise,
    currency: "INR",
    name: session.schoolName,
    description: "School fee payment",
    order_id: session.razorpayOrderId,
    handler: (response: RazorpaySuccessResponse) => {
      void handlers.onComplete(response)
    },
    modal: {
      ondismiss: () => handlers.onDismiss?.(),
    },
  })
  instance.open()
}