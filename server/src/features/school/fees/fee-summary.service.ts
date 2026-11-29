import { and, eq, gte, lte, sql } from "drizzle-orm"
import type { z } from "zod"

import { getDb } from "../../../db"
import { feePayments, studentFeeAssignments } from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import type { feeSummaryQuerySchema } from "./fee.schemas"

type SummaryQuery = z.infer<typeof feeSummaryQuerySchema>

export async function getFeeCollectionSummary(school: ResolvedSchool, query: SummaryQuery) {
  const assignmentFilters = [
    eq(studentFeeAssignments.schoolId, school.id),
    eq(studentFeeAssignments.academicYearId, query.academicYearId),
    eq(studentFeeAssignments.status, "active"),
  ]
  const [assignmentTotals] = await getDb()
    .select({
      assignedPaise: sql<number>`coalesce(sum(${studentFeeAssignments.assignedTotalPaise}), 0)::int`,
      concessionPaise: sql<number>`coalesce(sum(${studentFeeAssignments.concessionTotalPaise}), 0)::int`,
      payablePaise: sql<number>`coalesce(sum(${studentFeeAssignments.payableTotalPaise}), 0)::int`,
      collectedPaise: sql<number>`coalesce(sum(${studentFeeAssignments.paidTotalPaise}), 0)::int`,
      activeAssignments: sql<number>`count(*)::int`,
    })
    .from(studentFeeAssignments)
    .where(and(...assignmentFilters))

  const paymentFilters = [
    eq(feePayments.schoolId, school.id),
    eq(feePayments.status, "success"),
  ]
  if (query.fromDate) {
    paymentFilters.push(gte(sql`coalesce(${feePayments.paymentDate}, ${feePayments.createdAt})`, new Date(query.fromDate)))
  }
  if (query.toDate) {
    paymentFilters.push(
      lte(sql`coalesce(${feePayments.paymentDate}, ${feePayments.createdAt})`, new Date(`${query.toDate}T23:59:59.999Z`)),
    )
  }
  const [paymentTotals] = await getDb()
    .select({
      paymentCount: sql<number>`count(*)::int`,
      paymentPaise: sql<number>`coalesce(sum(${feePayments.amountPaise}), 0)::int`,
    })
    .from(feePayments)
    .where(and(...paymentFilters))

  const payable = assignmentTotals?.payablePaise ?? 0
  const collected = assignmentTotals?.collectedPaise ?? 0
  return {
    academicYearId: query.academicYearId,
    activeAssignments: assignmentTotals?.activeAssignments ?? 0,
    assignedTotalPaise: assignmentTotals?.assignedPaise ?? 0,
    concessionTotalPaise: assignmentTotals?.concessionPaise ?? 0,
    payableTotalPaise: payable,
    collectedTotalPaise: collected,
    outstandingPaise: payable - collected,
    paymentsInPeriod: {
      count: paymentTotals?.paymentCount ?? 0,
      amountPaise: paymentTotals?.paymentPaise ?? 0,
    },
  }
}