/**
 * Portal fee API contracts (future parent/student portal).
 * Admin backend may expose stubs; portal service will implement these shapes.
 */

export type PortalFeeObligation = {
  assignmentId: string
  academicYearId: string
  structureName: string
  payableTotalPaise: number
  paidTotalPaise: number
  balancePaise: number
  paymentStatus: "paid" | "partially_paid" | "unpaid" | "waived"
  installments: Array<{
    id: string
    name: string
    dueDate: string
    amountPaise: number
    paidPaise: number
    status: string
  }>
}

export type PortalListObligationsResponse = {
  obligations: PortalFeeObligation[]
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

export type PortalListFeePaymentsResponse = {
  payments: PortalFeePaymentRow[]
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

export type PortalFeeReceiptResponse = {
  receipt: {
    id: string
    receiptNumber: string
    amountPaise: number
    snapshot: FeeReceiptSnapshot
    generatedAt: string
  }
}

/** GET /v1/mobile/portal/fees/obligations */