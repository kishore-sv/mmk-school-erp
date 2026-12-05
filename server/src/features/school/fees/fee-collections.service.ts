import { and, desc, eq, gte, inArray, lte, sql } from "drizzle-orm"
import type { z } from "zod"

import { getDb } from "../../../db"
import {
  feePaymentAllocations,
  feePayments,
  feeReceipts,
  studentEnrollments,
  studentFeeAssignments,
  studentFeeInstallmentObligations,
  students,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import { getFeeAssignment } from "./fee.context"
import { appendLedgerEntry, applyPaymentToInstallments, recomputeAssignmentBalances } from "./fee-ledger"
import type { feeDuesQuerySchema, feeOfflinePaymentSchema, feePaymentListQuerySchema } from "./fee.schemas"
import { parseAmountToPaise } from "./fee.schemas"
import { generateFeeReceipt } from "./fee-receipts.service"
import { randomUUID } from "node:crypto"

type DuesQuery = z.infer<typeof feeDuesQuerySchema>
type OfflinePayment = z.infer<typeof feeOfflinePaymentSchema>
type PaymentListQuery = z.infer<typeof feePaymentListQuerySchema>

function derivePaymentStatus(assignment: typeof studentFeeAssignments.$inferSelect): string {
  const balance = assignment.payableTotalPaise - assignment.paidTotalPaise
  if (assignment.payableTotalPaise === 0) {
    return "waived"
  }
  if (balance <= 0) {
    return "paid"
  }
  if (assignment.paidTotalPaise > 0) {
    return "partially_paid"
  }
  return "unpaid"
}

export async function listFeeDues(school: ResolvedSchool, query: DuesQuery) {
  const filters = [eq(studentFeeAssignments.schoolId, school.id), eq(studentFeeAssignments.status, "active")]
  if (query.academicYearId) {
    filters.push(eq(studentFeeAssignments.academicYearId, query.academicYearId))
  }
  if (query.gradeId) {
    filters.push(eq(studentFeeAssignments.gradeId, query.gradeId))
  }
  if (query.sectionId) {
    filters.push(eq(studentFeeAssignments.sectionId, query.sectionId))
  }
  if (query.studentId) {
    filters.push(eq(studentFeeAssignments.studentId, query.studentId))
  }
  const offset = (query.page - 1) * query.pageSize
  const rows = await getDb()
    .select({
      assignment: studentFeeAssignments,
      studentFirstName: students.firstName,
      studentLastName: students.lastName,
      studentNumber: students.studentNumber,
      admissionNumber: students.admissionNumber,
      rollNumber: studentEnrollments.rollNumber,
    })
    .from(studentFeeAssignments)
    .innerJoin(students, eq(students.id, studentFeeAssignments.studentId))
    .innerJoin(studentEnrollments, eq(studentEnrollments.id, studentFeeAssignments.studentEnrollmentId))
    .where(and(...filters))
    .orderBy(desc(studentFeeAssignments.assignedAt))
    .limit(query.pageSize)
    .offset(offset)

  const assignmentIds = rows.map((row) => row.assignment.id)
  const installments =
    assignmentIds.length > 0
      ? await getDb()
          .select()
          .from(studentFeeInstallmentObligations)
          .where(
            and(
              eq(studentFeeInstallmentObligations.schoolId, school.id),
              inArray(studentFeeInstallmentObligations.assignmentId, assignmentIds),
            ),
          )
      : []
  const nextDueByAssignment = new Map<string, string>()
  const today = new Date().toISOString().slice(0, 10)
  for (const inst of installments) {
    if (inst.status === "paid" || inst.status === "waived") {
      continue
    }
    const current = nextDueByAssignment.get(inst.assignmentId)
    if (!current || inst.dueDate < current) {
      nextDueByAssignment.set(inst.assignmentId, inst.dueDate)
    }
  }

  let dues = rows.map(({ assignment, studentFirstName, studentLastName, studentNumber, admissionNumber, rollNumber }) => {
    const balancePaise = assignment.payableTotalPaise - assignment.paidTotalPaise
    const paymentStatus = derivePaymentStatus(assignment)
    const nextDueDate = nextDueByAssignment.get(assignment.id) ?? null
    const status =
      balancePaise > 0 && nextDueDate !== null && nextDueDate < today ? "overdue" : paymentStatus
    return {
      assignmentId: assignment.id,
      studentId: assignment.studentId,
      studentName: `${studentFirstName} ${studentLastName}`.trim(),
      studentNumber,
      admissionNumber,
      rollNumber,
      academicYearId: assignment.academicYearId,
      gradeId: assignment.gradeId,
      sectionId: assignment.sectionId,
      assignedTotalPaise: assignment.assignedTotalPaise,
      concessionTotalPaise: assignment.concessionTotalPaise,
      payableTotalPaise: assignment.payableTotalPaise,
      paidTotalPaise: assignment.paidTotalPaise,
      balancePaise,
      nextDueDate,
      paymentStatus: status,
      structureName: assignment.structureName,
    }
  })
  if (query.paymentStatus) {
    dues = dues.filter((row) => row.paymentStatus === query.paymentStatus)
  }
  return {
    dues,
    page: query.page,
    pageSize: query.pageSize,
  }
}

export async function listFeePayments(school: ResolvedSchool, query: PaymentListQuery) {
  const filters = [eq(feePayments.schoolId, school.id)]
  if (query.studentId) {
    filters.push(eq(feePayments.studentId, query.studentId))
  }
  if (query.status) {
    filters.push(eq(feePayments.status, query.status))
  }
  if (query.paymentMethod) {
    filters.push(eq(feePayments.paymentMethod, query.paymentMethod))
  }
  if (query.provider) {
    filters.push(eq(feePayments.provider, query.provider))
  }
  if (query.fromDate) {
    filters.push(gte(sql`coalesce(${feePayments.paymentDate}, ${feePayments.createdAt})`, new Date(query.fromDate)))
  }
  if (query.toDate) {
    filters.push(
      lte(sql`coalesce(${feePayments.paymentDate}, ${feePayments.createdAt})`, new Date(`${query.toDate}T23:59:59.999Z`)),
    )
  }
  const offset = (query.page - 1) * query.pageSize
  const rows = await getDb()
    .select({
      payment: feePayments,
      studentFirstName: students.firstName,
      studentLastName: students.lastName,
      studentNumber: students.studentNumber,
      receiptNumber: feeReceipts.receiptNumber,
      receiptId: feeReceipts.id,
    })
    .from(feePayments)
    .innerJoin(students, eq(students.id, feePayments.studentId))
    .leftJoin(feeReceipts, eq(feeReceipts.paymentId, feePayments.id))
    .where(and(...filters))
    .orderBy(desc(feePayments.createdAt))
    .limit(query.pageSize)
    .offset(offset)
  return {
    payments: rows.map(({ payment, studentFirstName, studentLastName, studentNumber, receiptNumber, receiptId }) => ({
      id: payment.id,
      receiptId,
      receiptNumber,
      studentId: payment.studentId,
      studentName: `${studentFirstName} ${studentLastName}`.trim(),
      studentNumber,
      amountPaise: payment.amountPaise,
      paymentMethod: payment.paymentMethod,
      provider: payment.provider,
      providerOrderId: payment.providerOrderId,
      providerTransactionId: payment.providerTransactionId,
      internalOrderId: payment.internalOrderId,
      paymentReference: payment.paymentReference,
      paymentDate: payment.paymentDate?.toISOString() ?? payment.createdAt.toISOString(),
      status: payment.status,
      recordedByAdminId: payment.recordedByAdminId,
    })),
    page: query.page,
    pageSize: query.pageSize,
  }
}

export async function recordOfflinePayment(
  school: ResolvedSchool,
  actorId: string,
  body: OfflinePayment,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const assignment = await getFeeAssignment(school, body.assignmentId)
  const amountPaise = parseAmountToPaise(body.amountRupees)
  const balance = assignment.payableTotalPaise - assignment.paidTotalPaise
  if (amountPaise <= 0) {
    throw new ApiError(400, "VALIDATION_ERROR", "Payment amount must be positive.")
  }
  if (amountPaise > balance) {
    throw new ApiError(400, "VALIDATION_ERROR", "Payment exceeds the outstanding balance.")
  }

  const db = getDb()
  const internalOrderId = `OFF-${randomUUID()}`

  const result = await db.transaction(async (tx) => {
    const [payment] = await tx
      .insert(feePayments)
      .values({
        schoolId: school.id,
        studentId: assignment.studentId,
        assignmentId: assignment.id,
        amountPaise,
        paymentMethod: body.paymentMethod,
        status: "success",
        internalOrderId,
        paymentReference: body.paymentReference?.trim() || null,
        paymentDate: body.paymentDate ? new Date(body.paymentDate) : new Date(),
        remarks: body.remarks?.trim() || null,
        recordedByAdminId: actorId,
      })
      .returning()
    if (!payment) {
      throw new ApiError(500, "INTERNAL_ERROR", "Payment could not be recorded.")
    }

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
            amountPaise,
          )
        : [{ installmentObligationId: null as string | null, amountPaise }]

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

    const newPaid = assignment.paidTotalPaise + amountPaise
    await tx
      .update(studentFeeAssignments)
      .set({ paidTotalPaise: newPaid, updatedAt: new Date() })
      .where(eq(studentFeeAssignments.id, assignment.id))

    await appendLedgerEntry(tx, {
      schoolId: school.id,
      studentId: assignment.studentId,
      assignmentId: assignment.id,
      eventType: "payment",
      amountPaise: -amountPaise,
      description: body.remarks?.trim() || `Offline ${body.paymentMethod} payment`,
      referenceType: "fee_payment",
      referenceId: payment.id,
      recordedByAdminId: actorId,
    })

    const receipt = await generateFeeReceipt(tx, school, payment.id, actorId)
    await recomputeAssignmentBalances(tx, school.id, assignment.id)
    return { payment, receipt }
  })

  await insertSchoolAudit(db, {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "fees.offline_payment_recorded",
    entityType: "fee_payment",
    entityId: result.payment.id,
    afterData: { amountPaise, assignmentId: assignment.id },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })

  return {
    payment: {
      id: result.payment.id,
      amountPaise: result.payment.amountPaise,
      status: result.payment.status,
      internalOrderId: result.payment.internalOrderId,
    },
    receipt: result.receipt,
  }
}