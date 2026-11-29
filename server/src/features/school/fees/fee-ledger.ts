import { and, eq, sql } from "drizzle-orm"
import type { Database } from "../../../db"

export type FeeDbExecutor = Pick<Database, "insert" | "select" | "update" | "delete" | "execute">
import { feeLedgerEntries, studentFeeAssignments, studentFeeInstallmentObligations } from "../../../db/schema"
type FeeLedgerEventType =
  | "assignment"
  | "installment"
  | "concession"
  | "payment"
  | "allocation"
  | "refund"
  | "adjustment"
  | "late_fee"
  | "waiver"

export async function appendLedgerEntry(
  db: FeeDbExecutor,
  values: {
    schoolId: string
    studentId: string
    assignmentId?: string | null
    eventType: FeeLedgerEventType
    amountPaise: number
    description?: string | null
    referenceType?: string | null
    referenceId?: string | null
    metadata?: unknown
    recordedByAdminId?: string | null
  },
) {
  const [row] = await db
    .insert(feeLedgerEntries)
    .values({
      schoolId: values.schoolId,
      studentId: values.studentId,
      assignmentId: values.assignmentId ?? null,
      eventType: values.eventType,
      amountPaise: values.amountPaise,
      description: values.description ?? null,
      referenceType: values.referenceType ?? null,
      referenceId: values.referenceId ?? null,
      metadata: values.metadata ?? null,
      recordedByAdminId: values.recordedByAdminId ?? null,
    })
    .returning()
  return row
}

export async function recomputeAssignmentBalances(db: FeeDbExecutor, schoolId: string, assignmentId: string) {
  const ledgerFilter = and(
    eq(feeLedgerEntries.schoolId, schoolId),
    eq(feeLedgerEntries.assignmentId, assignmentId),
  )
  const [totals] = await db
    .select({
      obligation: sql<number>`coalesce(sum(case when ${feeLedgerEntries.amountPaise} > 0 then ${feeLedgerEntries.amountPaise} else 0 end), 0)`,
      credits: sql<number>`coalesce(sum(case when ${feeLedgerEntries.amountPaise} < 0 then -${feeLedgerEntries.amountPaise} else 0 end), 0)`,
    })
    .from(feeLedgerEntries)
    .where(ledgerFilter)
  const pendingInstallments = await db
    .select()
    .from(studentFeeInstallmentObligations)
    .where(
      and(
        eq(studentFeeInstallmentObligations.schoolId, schoolId),
        eq(studentFeeInstallmentObligations.assignmentId, assignmentId),
      ),
    )

  const [assignment] = await db
    .select()
    .from(studentFeeAssignments)
    .where(
      and(eq(studentFeeAssignments.schoolId, schoolId), eq(studentFeeAssignments.id, assignmentId)),
    )
    .limit(1)
  if (!assignment) {
    return
  }

  const paidFromLedger = totals?.credits ?? assignment.paidTotalPaise
  await db
    .update(studentFeeAssignments)
    .set({
      paidTotalPaise: Math.min(paidFromLedger, assignment.payableTotalPaise),
      updatedAt: new Date(),
    })
    .where(and(eq(studentFeeAssignments.schoolId, schoolId), eq(studentFeeAssignments.id, assignmentId)))

  for (const inst of pendingInstallments) {
    const remaining = inst.amountPaise - inst.paidPaise
    let status: (typeof studentFeeInstallmentObligations.$inferSelect)["status"] = "unpaid"
    if (inst.paidPaise >= inst.amountPaise) {
      status = "paid"
    } else if (inst.paidPaise > 0) {
      status = "partially_paid"
    } else if (remaining > 0 && inst.dueDate < new Date().toISOString().slice(0, 10)) {
      status = "overdue"
    }
    await db
      .update(studentFeeInstallmentObligations)
      .set({ status, updatedAt: new Date() })
      .where(eq(studentFeeInstallmentObligations.id, inst.id))
  }
}

export function applyPaymentToInstallments(
  installments: Array<{ id: string; amountPaise: number; paidPaise: number }>,
  paymentPaise: number,
): Array<{ installmentObligationId: string; amountPaise: number }> {
  const allocations: Array<{ installmentObligationId: string; amountPaise: number }> = []
  let remaining = paymentPaise
  const ordered = [...installments].sort((a, b) => a.id.localeCompare(b.id))
  for (const inst of ordered) {
    if (remaining <= 0) {
      break
    }
    const due = inst.amountPaise - inst.paidPaise
    if (due <= 0) {
      continue
    }
    const applied = Math.min(due, remaining)
    allocations.push({ installmentObligationId: inst.id, amountPaise: applied })
    remaining -= applied
  }
  if (remaining > 0 && ordered.length === 0) {
    return []
  }
  if (remaining > 0 && ordered.length > 0) {
    const last = allocations[allocations.length - 1]
    if (last) {
      last.amountPaise += remaining
      remaining = 0
    }
  }
  return allocations
}