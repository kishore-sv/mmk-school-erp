import type { PortalOnlineCheckout } from "@/lib/fees/api"
import { confirmPortalRazorpayPayment } from "@/lib/fees/api"
import { launchPaytmCheckout } from "@/features/fees/paytm-checkout"
import { launchRazorpayCheckout } from "@/features/fees/razorpay-checkout"

export async function launchOnlineFeeCheckout(
  checkout: PortalOnlineCheckout,
  handlers: { onComplete?: () => void; onClose?: () => void },
): Promise<void> {
  if (checkout.provider === "paytm") {
    await launchPaytmCheckout(checkout, handlers)
    return
  }
  await launchRazorpayCheckout(checkout, {
    onComplete: async (response) => {
      await confirmPortalRazorpayPayment({
        feePaymentId: checkout.paymentId,
        razorpayOrderId: response.razorpay_order_id,
        razorpayPaymentId: response.razorpay_payment_id,
        razorpaySignature: response.razorpay_signature,
      })
      handlers.onComplete?.()
    },
    onDismiss: handlers.onClose,
  })
}