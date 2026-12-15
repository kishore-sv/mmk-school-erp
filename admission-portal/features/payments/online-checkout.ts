import type { ApplicationOnlineCheckout } from "./checkout-types"
import { confirmApplicationRazorpayPayment } from "./payment-api"
import { launchPaytmCheckout } from "./paytm-checkout"
import { launchRazorpayCheckout } from "./razorpay-checkout"

export async function launchApplicationFeeCheckout(
  checkout: ApplicationOnlineCheckout,
  handlers: { onComplete?: () => void; onClose?: () => void },
): Promise<void> {
  if (checkout.provider === "paytm") {
    await launchPaytmCheckout(checkout, handlers)
    return
  }
  await launchRazorpayCheckout(checkout, {
    onComplete: async (response) => {
      await confirmApplicationRazorpayPayment({
        paymentId: checkout.paymentId,
        razorpayOrderId: response.razorpay_order_id,
        razorpayPaymentId: response.razorpay_payment_id,
        razorpaySignature: response.razorpay_signature,
      })
      handlers.onComplete?.()
    },
    onDismiss: handlers.onClose,
  })
}