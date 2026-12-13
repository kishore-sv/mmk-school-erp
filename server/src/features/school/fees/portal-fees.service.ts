import { and, asc, desc, eq, inArray, isNull, or } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  feePayments,
  feeReceipts,
  studentFeeAssignments,
  studentFeeInstallmentObligations,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import type { PortalFeaturesUser } from "../portal-features/service"
import { contextStudentId, studentPlacement } from "../portal-features/service"

import type { z } from "zod"

import { getFeeAssignment } from "./fee.context"
import type { onlinePaymentCreateSchema } from "./fee.schemas"
import { createOnlinePaymentOrder } from "./payment-providers/payments-online.service"
import { getFeeReceipt } from "./fee-receipts.service"
import type {
  PortalFeeReceiptResponse,
  PortalListFeePaymentsResponse,
  PortalListObligationsResponse,
} from "./portal-fees.contract"

type PortalSessionSlice = { selectedStudentId: string | null }
type OnlinePaymentCreate = z.infer<typeof onlinePaymentCreateSchema>

export async function listPortalFeeObligations(
  school: ResolvedSchool,
  user: PortalFeaturesUser,
  session: PortalSessionSlice,
): Promise<PortalListObligationsResponse> {
  if (user.role === "teacher") {
    throw new ApiError(400, "VALIDATION_ERROR", "This view is not available for your role.")
  }

  const studentId = contextStudentId(user, session)
  const placement = await studentPlacement(school.id, studentId)
  if (!placement.enrollmentId) {
    return { obligations: [] }
  }

  const assignments = await getDb()
    .select()
    .from(studentFeeAssignments)
    .where(
      and(
        eq(studentFeeAssignments.schoolId, school.id),
        eq(studentFeeAssignments.studentId, studentId),
        eq(studentFeeAssignments.academicYearId, placement.academicYear.id),
        eq(studentFeeAssignments.status, "active"),
      ),
    )
    .orderBy(asc(studentFeeAssignments.assignedAt))

  if (assignments.length === 0) {
    return { obligations: [] }
  }

  const assignmentIds = assignments.map((row) => row.id)
  const installmentRows = await getDb()
    .select()
    .from(studentFeeInstallmentObligations)
    .where(
      and(
        eq(studentFeeInstallmentObligations.schoolId, school.id),
        inArray(studentFeeInstallmentObligations.assignmentId, assignmentIds),
      ),
    )
    .orderBy(asc(studentFeeInstallmentObligations.sequence))

  const installmentsByAssignment = new Map<string, typeof installmentRows>()
  for (const inst of installmentRows) {
    const list = installmentsByAssignment.get(inst.assignmentId) ?? []
    list.push(inst)
    installmentsByAssignment.set(inst.assignmentId, list)
  }

  const obligations = assignments.map((assignment): PortalListObligationsResponse["obligations"][number] => {
    const balancePaise = assignment.payableTotalPaise - assignment.paidTotalPaise
    const paymentStatus: PortalListObligationsResponse["obligations"][number]["paymentStatus"] =
      assignment.payableTotalPaise === 0
        ? "waived"
        : balancePaise <= 0
          ? "paid"
          : assignment.paidTotalPaise > 0
            ? "partially_paid"
            : "unpaid"
    return {
    assignmentId: assignment.id,
    academicYearId: assignment.academicYearId,
    structureName: assignment.structureName,
    payableTotalPaise: assignment.payableTotalPaise,
    paidTotalPaise: assignment.paidTotalPaise,
    balancePaise,
    paymentStatus,
    installments: (installmentsByAssignment.get(assignment.id) ?? []).map((inst) => ({
      id: inst.id,
      name: inst.name,
      dueDate: inst.dueDate,
      amountPaise: inst.amountPaise,
      paidPaise: inst.paidPaise,
      status: inst.status,
    })),
  }
  })

  return { obligations }
}

export async function listPortalFeePayments(
  school: ResolvedSchool,
  user: PortalFeaturesUser,
  session: PortalSessionSlice,
): Promise<PortalListFeePaymentsResponse> {
  if (user.role === "teacher") {
    throw new ApiError(400, "VALIDATION_ERROR", "This view is not available for your role.")
  }

  const studentId = contextStudentId(user, session)
  const placement = await studentPlacement(school.id, studentId)
  if (!placement.enrollmentId) {
    return { payments: [] }
  }

  const rows = await getDb()
    .select({
      payment: feePayments,
      receiptId: feeReceipts.id,
      receiptNumber: feeReceipts.receiptNumber,
      structureName: studentFeeAssignments.structureName,
    })
    .from(feePayments)
    .leftJoin(feeReceipts, eq(feeReceipts.paymentId, feePayments.id))
    .leftJoin(studentFeeAssignments, eq(studentFeeAssignments.id, feePayments.assignmentId))
    .where(
      and(
        eq(feePayments.schoolId, school.id),
        eq(feePayments.studentId, studentId),
        eq(feePayments.status, "success"),
        or(
          isNull(feePayments.assignmentId),
          eq(studentFeeAssignments.academicYearId, placement.academicYear.id),
        ),
      ),
    )
    .orderBy(desc(feePayments.createdAt))
    .limit(100)

  return {
    payments: rows.map(({ payment, receiptId, receiptNumber, structureName }) => ({
      id: payment.id,
      receiptId: receiptId ?? null,
      receiptNumber: receiptNumber ?? null,
      assignmentId: payment.assignmentId,
      structureName: structureName ?? null,
      amountPaise: payment.amountPaise,
      paymentMethod: payment.paymentMethod,
      provider: payment.provider,
      paymentReference: payment.paymentReference,
      paymentDate: (payment.paymentDate ?? payment.createdAt).toISOString(),
    })),
  }
}

export async function getPortalFeeReceipt(
  school: ResolvedSchool,
  user: PortalFeaturesUser,
  session: PortalSessionSlice,
  receiptId: string,
): Promise<PortalFeeReceiptResponse> {
  if (user.role === "teacher") {
    throw new ApiError(400, "VALIDATION_ERROR", "This view is not available for your role.")
  }

  const studentId = contextStudentId(user, session)
  const [receiptRow] = await getDb()
    .select({ studentId: feeReceipts.studentId })
    .from(feeReceipts)
    .where(and(eq(feeReceipts.schoolId, school.id), eq(feeReceipts.id, receiptId)))
    .limit(1)
  if (!receiptRow) {
    throw new ApiError(404, "NOT_FOUND", "The receipt was not found.")
  }
  if (receiptRow.studentId !== studentId) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to this receipt.")
  }

  return getFeeReceipt(school, receiptId) as Promise<PortalFeeReceiptResponse>
}

export async function createPortalOnlinePayment(
  school: ResolvedSchool,
  user: PortalFeaturesUser,
  session: PortalSessionSlice,
  body: OnlinePaymentCreate,
  callbackBaseUrl: string,
) {
  if (user.role === "teacher") {
    throw new ApiError(400, "VALIDATION_ERROR", "This view is not available for your role.")
  }

  const studentId = contextStudentId(user, session)
  const assignment = await getFeeAssignment(school, body.assignmentId)
  if (assignment.studentId !== studentId) {
    throw new ApiError(403, "FORBIDDEN", "You cannot pay fees for this student.")
  }

  const result = await createOnlinePaymentOrder(
    school,
    {
      recordedByAdminId: null,
      payerParentId: user.role === "parent" ? user.entityId : null,
    },
    body,
    callbackBaseUrl,
  )

  if (!result.reused && !result.checkout?.txnToken) {
    // #region agent log
    fetch("http://127.0.0.1:7583/ingest/64e822e7-5ab6-4c30-9c15-e35a88406adc", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Debug-Session-Id": "d0cc37" },
      body: JSON.stringify({
        sessionId: "d0cc37",
        runId: "pre-fix",
        hypothesisId: "E",
        location: "portal-fees.service.ts:createPortalOnlinePayment",
        message: "PAYMENT_INIT_FAILED — missing checkout txnToken",
        data: { reused: result.reused, hasCheckout: Boolean(result.checkout), assignmentId: body.assignmentId },
        timestamp: Date.now(),
      }),
    }).catch(() => {})
    // #endregion
    throw new ApiError(502, "PAYMENT_INIT_FAILED", "The payment gateway could not start this transaction. Try again later.")
  }

  return result
}