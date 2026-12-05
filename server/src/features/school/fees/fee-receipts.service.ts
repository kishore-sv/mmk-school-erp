import { and, eq } from "drizzle-orm"

import type { FeeDbExecutor } from "./fee-ledger"
import { getDb } from "../../../db"
import {
  feePaymentAllocations,
  feePayments,
  feeReceipts,
  schoolFeeReceiptCounters,
  studentFeeAssignmentItems,
  studentFeeAssignments,
  students,
} from "../../../db/schema"
import { formatInr } from "../../../lib/money"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { assetUrl } from "../../../storage/asset-url"
import { ApiError } from "../../platform/errors"

export type FeeReceiptSnapshotSchool = {
  id: string
  name: string
  code: string
  logoUrl?: string | null
}

async function nextReceiptNumber(tx: FeeDbExecutor, schoolId: string): Promise<string> {
  const [existing] = await tx
    .select()
    .from(schoolFeeReceiptCounters)
    .where(eq(schoolFeeReceiptCounters.schoolId, schoolId))
    .limit(1)
  const next = existing ? existing.nextNumber : 1
  if (existing) {
    await tx
      .update(schoolFeeReceiptCounters)
      .set({ nextNumber: next + 1 })
      .where(eq(schoolFeeReceiptCounters.schoolId, schoolId))
  } else {
    await tx.insert(schoolFeeReceiptCounters).values({ schoolId, nextNumber: next + 1 })
  }
  const year = new Date().getFullYear()
  return `FEE/${year}/${String(next).padStart(6, "0")}`
}

export async function generateFeeReceipt(
  db: FeeDbExecutor,
  school: ResolvedSchool,
  paymentId: string,
  actorId: string | null,
) {
  const [payment] = await db
    .select()
    .from(feePayments)
    .where(and(eq(feePayments.schoolId, school.id), eq(feePayments.id, paymentId)))
    .limit(1)
  if (!payment) {
    throw new ApiError(404, "NOT_FOUND", "The payment was not found.")
  }
  const [existing] = await db
    .select()
    .from(feeReceipts)
    .where(and(eq(feeReceipts.schoolId, school.id), eq(feeReceipts.paymentId, paymentId)))
    .limit(1)
  if (existing) {
    return {
      id: existing.id,
      receiptNumber: existing.receiptNumber,
      snapshot: existing.snapshot,
    }
  }
  const [student] = await db
    .select()
    .from(students)
    .where(and(eq(students.schoolId, school.id), eq(students.id, payment.studentId)))
    .limit(1)
  let assignment = null
  if (payment.assignmentId) {
    assignment = (
      await db
        .select()
        .from(studentFeeAssignments)
        .where(
          and(eq(studentFeeAssignments.schoolId, school.id), eq(studentFeeAssignments.id, payment.assignmentId)),
        )
        .limit(1)
    )[0]
  }
  const allocations = await db
    .select()
    .from(feePaymentAllocations)
    .where(and(eq(feePaymentAllocations.schoolId, school.id), eq(feePaymentAllocations.paymentId, paymentId)))
  const assignmentItems = assignment
    ? await db
        .select()
        .from(studentFeeAssignmentItems)
        .where(
          and(
            eq(studentFeeAssignmentItems.schoolId, school.id),
            eq(studentFeeAssignmentItems.assignmentId, assignment.id),
          ),
        )
    : []
  const receiptNumber = await nextReceiptNumber(db, school.id)
  const snapshot = {
    school: {
      id: school.id,
      name: school.name,
      code: school.schoolCode,
      logoStorageKey: school.logoStorageKey,
    },
    receiptNumber,
    generatedAt: new Date().toISOString(),
    student: student
      ? {
          id: student.id,
          name: `${student.firstName} ${student.middleName ? `${student.middleName} ` : ""}${student.lastName}`.trim(),
        }
      : null,
    assignment: assignment
      ? {
          id: assignment.id,
          structureName: assignment.structureName,
          payableTotalPaise: assignment.payableTotalPaise,
          paidTotalPaise: assignment.paidTotalPaise + payment.amountPaise,
        }
      : null,
    payment: {
      id: payment.id,
      amountPaise: payment.amountPaise,
      amountFormatted: formatInr(payment.amountPaise),
      method: payment.paymentMethod,
      reference: payment.paymentReference,
      date: (payment.paymentDate ?? payment.createdAt).toISOString(),
    },
    allocations: allocations.map((a) => ({
      amountPaise: a.amountPaise,
      amountFormatted: formatInr(a.amountPaise),
      installmentObligationId: a.installmentObligationId,
    })),
    lineItems: assignmentItems.map((item) => ({
      code: item.feeHeadCode,
      name: item.feeHeadName,
      amountPaise: item.optedIn ? item.amountPaise : 0,
    })),
  }
  const [receipt] = await db
    .insert(feeReceipts)
    .values({
      schoolId: school.id,
      paymentId,
      studentId: payment.studentId,
      assignmentId: payment.assignmentId,
      receiptNumber,
      amountPaise: payment.amountPaise,
      snapshot,
      generatedByAdminId: actorId,
    })
    .returning()
  return {
    id: receipt?.id,
    receiptNumber,
    snapshot,
  }
}

function snapshotSchoolLogoKey(snapshot: unknown): string | null {
  if (!snapshot || typeof snapshot !== "object" || !("school" in snapshot)) {
    return null
  }
  const school = (snapshot as { school?: { logoStorageKey?: string | null } }).school
  return school?.logoStorageKey ?? null
}

export async function getFeeReceipt(school: ResolvedSchool, receiptId: string) {
  const [row] = await getDb()
    .select()
    .from(feeReceipts)
    .where(and(eq(feeReceipts.schoolId, school.id), eq(feeReceipts.id, receiptId)))
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The receipt was not found.")
  }
  const logoKey = snapshotSchoolLogoKey(row.snapshot) ?? school.logoStorageKey
  const logoUrl = await assetUrl(logoKey)
  const snapshot =
    row.snapshot && typeof row.snapshot === "object"
      ? {
          ...(row.snapshot as Record<string, unknown>),
          school: {
            ...((row.snapshot as { school?: FeeReceiptSnapshotSchool }).school ?? {
              id: school.id,
              name: school.name,
              code: school.schoolCode,
            }),
            logoUrl,
          },
        }
      : row.snapshot

  return {
    receipt: {
      id: row.id,
      receiptNumber: row.receiptNumber,
      amountPaise: row.amountPaise,
      snapshot,
      generatedAt: row.generatedAt.toISOString(),
    },
  }
}