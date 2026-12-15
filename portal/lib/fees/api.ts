import { portalApi } from "@/lib/api"

export type PortalFeeInstallment = {
  id: string
  name: string
  dueDate: string
  amountPaise: number
  paidPaise: number
  status: string
}

export type PortalFeeObligation = {
  assignmentId: string
  academicYearId: string
  structureName: string
  payableTotalPaise: number
  paidTotalPaise: number
  balancePaise: number
  paymentStatus: "paid" | "partially_paid" | "unpaid" | "waived"
  installments: PortalFeeInstallment[]
}

export type PortalFeePaymentRow = {
  id: string
  receiptId: string | null
  receiptNumber: string | null
  assignmentId: string | null
  structureName: string | null
  amountPaise: number
  paymentMethod: string
  provider: string | null
  paymentReference: string | null
  paymentDate: string
}

export type FeeReceiptSnapshot = {
  school: { id: string; name: string; code: string; logoUrl?: string | null }
  receiptNumber: string
  generatedAt: string
  student: { id: string; name: string } | null
  assignment: {
    id: string
    structureName: string
    payableTotalPaise: number
    paidTotalPaise: number
  } | null
  payment: {
    id: string
    amountPaise: number
    amountFormatted: string
    method: string
    reference: string | null
    date: string
  }
  allocations: Array<{ amountPaise: number; amountFormatted: string; installmentObligationId: string | null }>
  lineItems: Array<{ code: string; name: string; amountPaise: number }>
}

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

export type PortalOnlineCheckout = PaytmCheckoutSession | RazorpayCheckoutSession

export async function fetchPortalFeeObligations() {
  return portalApi<{ obligations: PortalFeeObligation[] }>("/fees/obligations")
}

export async function fetchPortalFeePayments() {
  return portalApi<{ payments: PortalFeePaymentRow[] }>("/fees/payments")
}

export async function fetchPortalFeeReceipt(receiptId: string) {
  return portalApi<{
    receipt: {
      id: string
      receiptNumber: string
      amountPaise: number
      snapshot: FeeReceiptSnapshot
      generatedAt: string
    }
  }>(`/fees/receipts/${encodeURIComponent(receiptId)}`)
}

export async function createPortalOnlinePayment(body: {
  assignmentId: string
  amountRupees?: string
  idempotencyKey?: string
}) {
  return portalApi<{
    payment: { id: string; internalOrderId: string; amountPaise: number; status: string }
    reused: boolean
    checkout: PortalOnlineCheckout | null
  }>("/fees/payments/online", {
    method: "POST",
    body: JSON.stringify(body),
  })
}

export async function confirmPortalRazorpayPayment(body: {
  feePaymentId: string
  razorpayOrderId: string
  razorpayPaymentId: string
  razorpaySignature: string
}) {
  return portalApi<{ payment: unknown; idempotent: boolean }>("/fees/payments/online/confirm", {
    method: "POST",
    body: JSON.stringify(body),
  })
}