import type { PaytmCheckoutSession } from "./checkout-types"

type PaytmCheckoutJs = {
  init: (config: Record<string, unknown>) => Promise<void>
  invoke: () => void
}

declare global {
  interface Window {
    Paytm?: {
      CheckoutJS?: PaytmCheckoutJs
    }
  }
}

function scriptUrl(session: PaytmCheckoutSession): string {
  const host =
    session.environment === "production"
      ? "https://secure.paytmpayments.com"
      : "https://securestage.paytmpayments.com"
  return `${host}/merchantpgpui/checkoutjs/merchants/${encodeURIComponent(session.mid)}.js`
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
    script.onerror = () => reject(new Error("Paytm checkout could not be loaded."))
    document.body.appendChild(script)
  })
}

export async function launchPaytmCheckout(
  session: PaytmCheckoutSession,
  handlers: {
    onComplete?: () => void
    onClose?: () => void
  },
): Promise<void> {
  await loadScript(scriptUrl(session))
  const checkout = window.Paytm?.CheckoutJS
  if (!checkout) {
    throw new Error("Paytm checkout is unavailable in this browser.")
  }

  await checkout.init({
    root: "",
    flow: "DEFAULT",
    data: {
      orderId: session.orderId,
      token: session.txnToken,
      tokenType: "TXN_TOKEN",
      amount: session.amountInr,
    },
    handler: {
      notifyMerchant(eventName: string) {
        if (eventName === "APP_CLOSED") {
          handlers.onClose?.()
        }
        if (eventName === "PAYMENT_SUCCESS" || eventName === "PAYMENT_FAILURE" || eventName === "PAYMENT_PENDING") {
          handlers.onComplete?.()
        }
      },
    },
  })
  checkout.invoke()
}