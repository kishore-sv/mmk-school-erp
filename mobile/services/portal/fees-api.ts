import { mobileApi } from "../api/client"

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

export async function fetchPortalFeeObligations(schoolCode: string, accessToken: string) {
  return mobileApi<{ obligations: PortalFeeObligation[] }>("/v1/mobile/portal/fees/obligations", {
    schoolCode,
    accessToken,
  })
}

export async function fetchPortalFeePayments(schoolCode: string, accessToken: string) {
  return mobileApi<{ payments: PortalFeePaymentRow[] }>("/v1/mobile/portal/fees/payments", {
    schoolCode,
    accessToken,
  })
}

export async function fetchPortalFeeReceipt(schoolCode: string, accessToken: string, receiptId: string) {
  return mobileApi<{
    receipt: {
      id: string
      receiptNumber: string
      amountPaise: number
      snapshot: FeeReceiptSnapshot
      generatedAt: string
    }
  }>(`/v1/mobile/portal/fees/receipts/${encodeURIComponent(receiptId)}`, {
    schoolCode,
    accessToken,
  })
}