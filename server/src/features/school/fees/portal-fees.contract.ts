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

/** Reserved route: GET /portal/fees/obligations - not yet implemented in admin router. */
export function portalListObligationsNotImplemented(): never {
  const error = new Error("Portal fee obligations are not implemented.") as Error & { status?: number; code?: string }
  error.status = 501
  error.code = "NOT_IMPLEMENTED"
  throw error
}