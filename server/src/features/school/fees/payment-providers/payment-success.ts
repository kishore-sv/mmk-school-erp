import { and, eq } from "drizzle-orm"

import { getDb } from "../../../../db"
import {
  feePayments,
  studentFeeAssignments,
  studentFeeInstallmentObligations,
  feePaymentAllocations,
} from "../../../../db/schema"
import type { ResolvedSchool } from "../../../../middleware/tenant-host"
import { ApiError } from "../../../platform/errors"
import { appendLedgerEntry, applyPaymentToInstallments, recomputeAssignmentBalances } from "../fee-ledger"
import { generateFeeReceipt } from "../fee-receipts.service"

export async function applyVerifiedPaymentSuccess(
  school: ResolvedSchool,
  paymentId: string,
  details: { providerTransactionId?: string; metadata?: unknown },
) {
  return getDb().transaction(async (tx) => {
    const [payment] = await tx
      .select()
      .from(feePayments)
      .where(and(eq(feePayments.schoolId, school.id), eq(feePayments.id, paymentId)))
      .limit(1)
    if (!payment) {
      throw new ApiError(404, "NOT_FOUND", "Payment not found.")
    }
    if (payment.status === "success") {
      return payment
    }
    if (!payment.assignmentId) {
      throw new ApiError(400, "INVALID_STATE", "Payment is not linked to an assignment.")
    }
    const [assignment] = await tx
      .select()
      .from(studentFeeAssignments)
      .where(
        and(
          eq(studentFeeAssignments.schoolId, school.id),
          eq(studentFeeAssignments.id, payment.assignmentId),
        ),
      )
      .limit(1)
    if (!assignment) {
      throw new ApiError(404, "NOT_FOUND", "Assignment not found.")
    }
    const [updatedPayment] = await tx
      .update(feePayments)
      .set({
        status: "success",
        providerTransactionId: details.providerTransactionId ?? payment.providerTransactionId,
        paymentDate: new Date(),
        metadata: details.metadata ?? payment.metadata,
        updatedAt: new Date(),
      })
      .where(eq(feePayments.id, payment.id))
      .returning()

    const installments = await tx
      .select()
      .from(studentFeeInstallmentObligations)
      .where(
        and(
          eq(studentFeeInstallmentObligations.schoolId, school.id),
          eq(studentFeeInstallmentObligations.assignmentId, assignment.id),
        ),
      )

    const allocationPlan =
      assignment.paymentMode === "installments" && installments.length > 0
        ? applyPaymentToInstallments(
            installments.map((i) => ({
              id: i.id,
              amountPaise: i.amountPaise,
              paidPaise: i.paidPaise,
            })),
            payment.amountPaise,
          )
        : [{ installmentObligationId: null as string | null, amountPaise: payment.amountPaise }]

    for (const alloc of allocationPlan) {
      await tx.insert(feePaymentAllocations).values({
        schoolId: school.id,
        paymentId: payment.id,
        assignmentId: assignment.id,
        installmentObligationId: alloc.installmentObligationId,
        amountPaise: alloc.amountPaise,
      })
      if (alloc.installmentObligationId) {
        const inst = installments.find((i) => i.id === alloc.installmentObligationId)
        if (inst) {
          const paidPaise = inst.paidPaise + alloc.amountPaise
          const status = paidPaise >= inst.amountPaise ? "paid" : "partially_paid"
          await tx
            .update(studentFeeInstallmentObligations)
            .set({ paidPaise, status, updatedAt: new Date() })
            .where(eq(studentFeeInstallmentObligations.id, inst.id))
        }
      }
    }

    await tx
      .update(studentFeeAssignments)
      .set({
        paidTotalPaise: assignment.paidTotalPaise + payment.amountPaise,
        updatedAt: new Date(),
      })
      .where(eq(studentFeeAssignments.id, assignment.id))

    await appendLedgerEntry(tx, {
      schoolId: school.id,
      studentId: payment.studentId,
      assignmentId: assignment.id,
      eventType: "payment",
      amountPaise: -payment.amountPaise,
      description: "Online payment",
      referenceType: "fee_payment",
      referenceId: payment.id,
    })

    await generateFeeReceipt(tx, school, payment.id, payment.recordedByAdminId)
    await recomputeAssignmentBalances(tx, school.id, assignment.id)
    return updatedPayment ?? payment
  })
}