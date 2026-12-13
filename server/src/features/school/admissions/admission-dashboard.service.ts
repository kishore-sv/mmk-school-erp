import { and, eq, gte, inArray, lte, ne, or, sql } from "drizzle-orm"
import type { z } from "zod"

import { getDb } from "../../../db"
import {
  academicYears,
  admissionApplicationEvents,
  admissionApplicationPayments,
  admissionApplications,
  admissionCycles,
  admissionEnquiries,
  grades,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { correctionOverdue } from "./admissions.shared"
import type {
  admissionDashboardActivityQuerySchema,
  admissionDashboardQuerySchema,
} from "./admission-dashboard.schemas"
import type { EffectivePermissions } from "../authorization/authorization.service"

type DashboardQuery = z.infer<typeof admissionDashboardQuerySchema>
type ActivityQuery = z.infer<typeof admissionDashboardActivityQuerySchema>

const DISTRIBUTION_STATUSES = [
  "submitted",
  "under_review",
  "correction_required",
  "accepted",
  "rejected",
  "enrolled",
] as const

const ACTIVITY_EVENT_KINDS = [
  "submitted",
  "review_started",
  "correction_requested",
  "correction_resubmitted",
  "accepted",
  "rejected",
  "enrollment_completed",
] as const

function canReadResource(permissions: EffectivePermissions, resource: string): boolean {
  return permissions.isSuperAdmin || Boolean(permissions.pages[resource]?.read)
}

function dateRangeBounds(fromDate?: string, toDate?: string) {
  return {
    from: fromDate ? new Date(`${fromDate}T00:00:00.000Z`) : null,
    to: toDate ? new Date(`${toDate}T23:59:59.999Z`) : null,
  }
}

async function loadAcademicYearScope(schoolId: string, academicYearId?: string) {
  if (!academicYearId) {
    return null
  }
  const db = getDb()
  const [year] = await db
    .select()
    .from(academicYears)
    .where(and(eq(academicYears.schoolId, schoolId), eq(academicYears.id, academicYearId)))
    .limit(1)
  if (!year) {
    throw new ApiError(400, "VALIDATION_ERROR", "Academic year not found for this school.")
  }
  const enquiryFrom = year.admissionStartDate ?? year.startDate
  const enquiryTo = year.admissionEndDate ?? year.endDate
  return { year, enquiryFrom, enquiryTo }
}

function applicationFilterConditions(
  schoolId: string,
  query: { academicYearId?: string; gradeId?: string; fromDate?: string; toDate?: string },
  dateField: "submittedAt" | "createdAt" = "submittedAt",
) {
  const conditions = [eq(admissionApplications.schoolId, schoolId)]
  if (query.academicYearId) {
    conditions.push(eq(admissionApplications.academicYearId, query.academicYearId))
  }
  if (query.gradeId) {
    conditions.push(eq(admissionApplications.gradeId, query.gradeId))
  }
  const { from, to } = dateRangeBounds(query.fromDate, query.toDate)
  if (from) {
    conditions.push(gte(admissionApplications[dateField], from))
  }
  if (to) {
    conditions.push(lte(admissionApplications[dateField], to))
  }
  return conditions
}

export async function getAdmissionDashboard(
  school: ResolvedSchool,
  permissions: EffectivePermissions,
  query: DashboardQuery,
) {
  if (!canReadResource(permissions, "admission.applications")) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to admission analytics.")
  }

  const db = getDb()
  const yearScope = await loadAcademicYearScope(school.id, query.academicYearId)
  const tz = school.timezone || "Asia/Kolkata"
  const generatedAt = new Date().toISOString()

  const appConditions = applicationFilterConditions(school.id, query)
  const appCreatedConditions = applicationFilterConditions(school.id, query, "createdAt")

  const statusRows = await db
    .select({
      status: admissionApplications.status,
      count: sql<number>`count(*)::int`,
    })
    .from(admissionApplications)
    .where(and(...appCreatedConditions))
    .groupBy(admissionApplications.status)

  const statusCounts = Object.fromEntries(statusRows.map((r) => [r.status, r.count])) as Record<string, number>
  const totalApplications = statusRows.reduce((sum, r) => sum + r.count, 0)
  const withdrawn = statusCounts.withdrawn ?? 0
  const totalExcludingWithdrawn = totalApplications - withdrawn

  const summary = {
    totalApplications,
    newApplications: statusCounts.submitted ?? 0,
    submittedApplications: statusCounts.submitted ?? 0,
    underReviewApplications: statusCounts.under_review ?? 0,
    correctionRequiredApplications: statusCounts.correction_required ?? 0,
    acceptedApplications: statusCounts.accepted ?? 0,
    rejectedApplications: statusCounts.rejected ?? 0,
    enrolledStudents: statusCounts.enrolled ?? 0,
    pendingEnrollment: statusCounts.accepted ?? 0,
    totalAdmissionEnquiries: 0,
  }

  const distributionTotal = DISTRIBUTION_STATUSES.reduce(
    (sum, status) => sum + (statusCounts[status] ?? 0),
    0,
  )
  const statusDistribution = DISTRIBUTION_STATUSES.map((status) => {
    const count = statusCounts[status] ?? 0
    return {
      status,
      count,
      percentage: distributionTotal > 0 ? Math.round((count / distributionTotal) * 1000) / 10 : 0,
    }
  })

  const funnelStarted = totalExcludingWithdrawn
  const [funnelSubmittedRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(admissionApplications)
    .where(and(...appCreatedConditions, ne(admissionApplications.status, "withdrawn"), sql`${admissionApplications.submittedAt} is not null`))
  const funnelSubmitted = funnelSubmittedRow?.count ?? 0

  const [funnelUnderReviewRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(admissionApplications)
    .where(
      and(
        ...appCreatedConditions,
        ne(admissionApplications.status, "withdrawn"),
        inArray(admissionApplications.status, [
          "under_review",
          "correction_required",
          "accepted",
          "rejected",
          "enrolled",
        ]),
      ),
    )
  const funnelUnderReview = funnelUnderReviewRow?.count ?? 0

  const [funnelAcceptedRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(admissionApplications)
    .where(
      and(
        ...appCreatedConditions,
        ne(admissionApplications.status, "withdrawn"),
        inArray(admissionApplications.status, ["accepted", "enrolled"]),
      ),
    )
  const funnelAccepted = funnelAcceptedRow?.count ?? 0
  const funnelEnrolled = statusCounts.enrolled ?? 0

  function conversionRate(numerator: number, denominator: number) {
    if (denominator <= 0) return 0
    return Math.round((numerator / denominator) * 1000) / 10
  }

  const admissionFunnel = [
    { stage: "started", label: "Applications started", count: funnelStarted, conversionFromPrevious: null as number | null },
    {
      stage: "submitted",
      label: "Applications submitted",
      count: funnelSubmitted,
      conversionFromPrevious: conversionRate(funnelSubmitted, funnelStarted),
    },
    {
      stage: "under_review",
      label: "Applications under review",
      count: funnelUnderReview,
      conversionFromPrevious: conversionRate(funnelUnderReview, funnelSubmitted),
    },
    {
      stage: "accepted",
      label: "Applications accepted",
      count: funnelAccepted,
      conversionFromPrevious: conversionRate(funnelAccepted, funnelUnderReview),
    },
    {
      stage: "enrolled",
      label: "Students enrolled",
      count: funnelEnrolled,
      conversionFromPrevious: conversionRate(funnelEnrolled, funnelAccepted),
    },
  ]

  const granularity = query.trendGranularity
  const truncUnit = granularity === "monthly" ? "month" : granularity === "weekly" ? "week" : "day"
  let trendWhere = sql`school_id = ${school.id} AND submitted_at IS NOT NULL`
  if (query.academicYearId) {
    trendWhere = sql`${trendWhere} AND academic_year_id = ${query.academicYearId}`
  }
  if (query.gradeId) {
    trendWhere = sql`${trendWhere} AND grade_id = ${query.gradeId}`
  }
  if (query.fromDate) {
    trendWhere = sql`${trendWhere} AND submitted_at >= ${`${query.fromDate}T00:00:00.000Z`}::timestamptz`
  }
  if (query.toDate) {
    trendWhere = sql`${trendWhere} AND submitted_at <= ${`${query.toDate}T23:59:59.999Z`}::timestamptz`
  }
  const trendRows = await db.execute<{ period: string; count: number }>(sql`
    SELECT
      to_char(date_trunc(${sql.raw(`'${truncUnit}'`)}, submitted_at AT TIME ZONE ${tz}), 'YYYY-MM-DD') AS period,
      count(*)::int AS count
    FROM admission_applications
    WHERE ${trendWhere}
    GROUP BY 1
    ORDER BY 1
  `)

  const classRows = await db
    .select({
      gradeId: admissionApplications.gradeId,
      gradeName: grades.name,
      gradeCode: grades.code,
      displayOrder: grades.displayOrder,
      status: admissionApplications.status,
      count: sql<number>`count(*)::int`,
    })
    .from(admissionApplications)
    .innerJoin(grades, eq(grades.id, admissionApplications.gradeId))
    .where(and(...appCreatedConditions, ne(admissionApplications.status, "withdrawn")))
    .groupBy(
      admissionApplications.gradeId,
      grades.name,
      grades.code,
      grades.displayOrder,
      admissionApplications.status,
    )
    .orderBy(grades.displayOrder, grades.name)

  const classMap = new Map<
    string,
    {
      gradeId: string
      gradeName: string
      gradeCode: string
      total: number
      accepted: number
      rejected: number
      pending: number
      enrolled: number
    }
  >()
  for (const row of classRows) {
    let entry = classMap.get(row.gradeId)
    if (!entry) {
      entry = {
        gradeId: row.gradeId,
        gradeName: row.gradeName,
        gradeCode: row.gradeCode,
        total: 0,
        accepted: 0,
        rejected: 0,
        pending: 0,
        enrolled: 0,
      }
      classMap.set(row.gradeId, entry)
    }
    entry.total += row.count
    if (row.status === "accepted") entry.accepted += row.count
    if (row.status === "rejected") entry.rejected += row.count
    if (row.status === "enrolled") entry.enrolled += row.count
    if (["draft", "submitted", "under_review", "correction_required"].includes(row.status)) {
      entry.pending += row.count
    }
  }
  const classWise = [...classMap.values()].sort((a, b) => a.gradeName.localeCompare(b.gradeName))

  const overdueCorrectionRows = await db
    .select({
      id: admissionApplications.id,
      correctionDeadline: admissionApplications.correctionDeadline,
      status: admissionApplications.status,
    })
    .from(admissionApplications)
    .where(and(...appCreatedConditions, eq(admissionApplications.status, "correction_required")))

  const overdueCorrections = overdueCorrectionRows.filter((row) => correctionOverdue(row)).length

  const [enrollmentFailureRow] = await db
    .select({
      count: sql<number>`count(distinct ${admissionApplicationEvents.applicationId})::int`,
    })
    .from(admissionApplicationEvents)
    .innerJoin(admissionApplications, eq(admissionApplications.id, admissionApplicationEvents.applicationId))
    .where(
      and(
        eq(admissionApplicationEvents.schoolId, school.id),
        eq(admissionApplicationEvents.kind, "enrollment_failed"),
        eq(admissionApplications.status, "accepted"),
        query.academicYearId
          ? eq(admissionApplications.academicYearId, query.academicYearId)
          : sql`true`,
      ),
    )

  const pendingTasks = {
    awaitingReview: statusCounts.submitted ?? 0,
    pendingCorrection: statusCounts.correction_required ?? 0,
    overdueCorrection: overdueCorrections,
    awaitingEnrollment: statusCounts.accepted ?? 0,
    parentQueriesOpen: 0,
    publicEnquiriesOpen: 0,
    paymentAttention: 0,
    enrollmentFailures: enrollmentFailureRow?.count ?? 0,
  }

  let enquiryAnalytics: {
    parentQueries: Record<string, number>
    publicContact: Record<string, number>
    totalEnquiries: number
  } | null = null

  if (canReadResource(permissions, "admission.enquiries")) {
    const enquiryConditions = [eq(admissionEnquiries.schoolId, school.id)]
    if (yearScope) {
      enquiryConditions.push(gte(admissionEnquiries.createdAt, new Date(`${yearScope.enquiryFrom}T00:00:00.000Z`)))
      enquiryConditions.push(lte(admissionEnquiries.createdAt, new Date(`${yearScope.enquiryTo}T23:59:59.999Z`)))
    }
    const { from, to } = dateRangeBounds(query.fromDate, query.toDate)
    if (from) enquiryConditions.push(gte(admissionEnquiries.createdAt, from))
    if (to) enquiryConditions.push(lte(admissionEnquiries.createdAt, to))

    const enquiryRows = await db
      .select({
        channel: admissionEnquiries.channel,
        status: admissionEnquiries.status,
        count: sql<number>`count(*)::int`,
      })
      .from(admissionEnquiries)
      .where(and(...enquiryConditions))
      .groupBy(admissionEnquiries.channel, admissionEnquiries.status)

    const parentQueries = { total: 0, open: 0, in_progress: 0, waiting_for_parent: 0, resolved: 0 }
    const publicContact = { total: 0, open: 0, in_progress: 0, resolved: 0 }
    for (const row of enquiryRows) {
      if (row.channel === "parent_query") {
        parentQueries.total += row.count
        if (row.status === "open") parentQueries.open += row.count
        if (row.status === "in_progress") parentQueries.in_progress += row.count
        if (row.status === "waiting_for_parent") parentQueries.waiting_for_parent += row.count
        if (row.status === "resolved") parentQueries.resolved += row.count
      } else {
        publicContact.total += row.count
        if (row.status === "open") publicContact.open += row.count
        if (row.status === "in_progress") publicContact.in_progress += row.count
        if (row.status === "resolved") publicContact.resolved += row.count
      }
    }
    pendingTasks.parentQueriesOpen = parentQueries.open
    pendingTasks.publicEnquiriesOpen = publicContact.open
    enquiryAnalytics = {
      parentQueries,
      publicContact,
      totalEnquiries: parentQueries.total + publicContact.total,
    }
  }

  summary.totalAdmissionEnquiries = enquiryAnalytics?.totalEnquiries ?? 0

  let paymentAnalytics:
    | { enabled: false }
    | {
        enabled: true
        successfulCount: number
        pendingCount: number
        failedCount: number
        collectedPaise: number
        refundPaise: number
        netCollectedPaise: number
      }
    | null = null

  if (query.academicYearId) {
    const [cycle] = await db
      .select({ applicationFeeEnabled: admissionCycles.applicationFeeEnabled })
      .from(admissionCycles)
      .where(
        and(eq(admissionCycles.schoolId, school.id), eq(admissionCycles.academicYearId, query.academicYearId)),
      )
      .limit(1)

    const feesEnabled = Boolean(cycle?.applicationFeeEnabled)
    if (feesEnabled) {
      const paymentDateFilters = [
        eq(admissionApplicationPayments.schoolId, school.id),
        eq(admissionApplications.academicYearId, query.academicYearId),
      ]
      if (query.gradeId) {
        paymentDateFilters.push(eq(admissionApplications.gradeId, query.gradeId))
      }
      const { from, to } = dateRangeBounds(query.fromDate, query.toDate)
      if (from) {
        paymentDateFilters.push(
          gte(sql`coalesce(${admissionApplicationPayments.paidAt}, ${admissionApplicationPayments.createdAt})`, from),
        )
      }
      if (to) {
        paymentDateFilters.push(
          lte(sql`coalesce(${admissionApplicationPayments.paidAt}, ${admissionApplicationPayments.createdAt})`, to),
        )
      }

      const [paymentAgg] = await db
        .select({
          successfulCount: sql<number>`count(*) filter (where ${admissionApplicationPayments.status} = 'success')::int`,
          collectedPaise: sql<number>`coalesce(sum(${admissionApplicationPayments.amountPaise}) filter (where ${admissionApplicationPayments.status} = 'success'), 0)::int`,
        })
        .from(admissionApplicationPayments)
        .innerJoin(admissionApplications, eq(admissionApplications.id, admissionApplicationPayments.applicationId))
        .where(and(...paymentDateFilters))

      const appPayConditions = [
        eq(admissionApplications.schoolId, school.id),
        eq(admissionApplications.academicYearId, query.academicYearId),
        ne(admissionApplications.status, "withdrawn"),
        inArray(admissionApplications.paymentStatus, ["pending", "failed"]),
      ]
      if (query.gradeId) appPayConditions.push(eq(admissionApplications.gradeId, query.gradeId))

      const [appPayRow] = await db
        .select({
          pendingCount: sql<number>`count(*) filter (where ${admissionApplications.paymentStatus} = 'pending')::int`,
          failedCount: sql<number>`count(*) filter (where ${admissionApplications.paymentStatus} = 'failed')::int`,
        })
        .from(admissionApplications)
        .where(and(...appPayConditions))

      const pendingPay = appPayRow?.pendingCount ?? 0
      const failedPay = appPayRow?.failedCount ?? 0
      pendingTasks.paymentAttention = pendingPay + failedPay

      paymentAnalytics = {
        enabled: true,
        successfulCount: paymentAgg?.successfulCount ?? 0,
        pendingCount: pendingPay,
        failedCount: failedPay,
        collectedPaise: paymentAgg?.collectedPaise ?? 0,
        refundPaise: 0,
        netCollectedPaise: paymentAgg?.collectedPaise ?? 0,
      }
    } else {
      paymentAnalytics = { enabled: false }
    }
  }

  const acceptedCount = statusCounts.accepted ?? 0
  const enrolledCount = statusCounts.enrolled ?? 0
  const enrollmentAnalytics = {
    acceptedApplications: acceptedCount + enrolledCount,
    pendingEnrollment: acceptedCount,
    enrolledStudents: enrolledCount,
    conversionRate:
      acceptedCount + enrolledCount > 0
        ? Math.round((enrolledCount / (acceptedCount + enrolledCount)) * 1000) / 10
        : 0,
    classWiseEnrolled: classWise.map((c) => ({
      gradeId: c.gradeId,
      gradeName: c.gradeName,
      enrolled: c.enrolled,
    })),
  }

  const visibility = {
    applications: true,
    enquiries: canReadResource(permissions, "admission.enquiries"),
    enrollment: canReadResource(permissions, "student.enrollment"),
    payments: canReadResource(permissions, "admission.applications"),
  }

  return {
    generatedAt,
    timezone: tz,
    filters: {
      academicYearId: query.academicYearId ?? null,
      gradeId: query.gradeId ?? null,
      fromDate: query.fromDate ?? null,
      toDate: query.toDate ?? null,
      trendGranularity: granularity,
    },
    visibility,
    summary,
    statusDistribution,
    applicationTrends: trendRows.map((r) => ({ period: r.period, count: r.count })),
    classWise,
    admissionFunnel,
    pendingTasks,
    enrollmentAnalytics,
    enquiryAnalytics,
    paymentAnalytics,
  }
}

export async function listAdmissionDashboardActivity(
  school: ResolvedSchool,
  permissions: EffectivePermissions,
  query: ActivityQuery,
) {
  if (!canReadResource(permissions, "admission.applications")) {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to admission activity.")
  }

  const db = getDb()
  const page = query.page
  const pageSize = query.pageSize
  const offset = (page - 1) * pageSize

  const eventConditions = [
    eq(admissionApplicationEvents.schoolId, school.id),
    inArray(admissionApplicationEvents.kind, [...ACTIVITY_EVENT_KINDS]),
    or(
      eq(admissionApplicationEvents.visibility, "parent_visible"),
      inArray(admissionApplicationEvents.kind, [...ACTIVITY_EVENT_KINDS]),
    ),
  ]

  const appJoinConditions = [eq(admissionApplications.id, admissionApplicationEvents.applicationId)]
  if (query.academicYearId) {
    appJoinConditions.push(eq(admissionApplications.academicYearId, query.academicYearId))
  }
  if (query.gradeId) {
    appJoinConditions.push(eq(admissionApplications.gradeId, query.gradeId))
  }
  const { from, to } = dateRangeBounds(query.fromDate, query.toDate)
  if (from) eventConditions.push(gte(admissionApplicationEvents.createdAt, from))
  if (to) eventConditions.push(lte(admissionApplicationEvents.createdAt, to))

  const canEnquiries = canReadResource(permissions, "admission.enquiries")
  const yearScope = await loadAcademicYearScope(school.id, query.academicYearId)

  type ActivityRow = {
    id: string
    activity_kind: string
    description: string
    reference: string
    application_id: string | null
    enquiry_id: string | null
    occurred_at: Date
    actor_label: string | null
  }

  const eventKindsSql = sql.join(
    ACTIVITY_EVENT_KINDS.map((kind) => sql`${kind}`),
    sql`, `,
  )

  let unionSql = sql`
    SELECT
      e.id::text AS id,
      e.kind AS activity_kind,
      e.summary AS description,
      a.application_number AS reference,
      e.application_id::text AS application_id,
      NULL::text AS enquiry_id,
      e.created_at AS occurred_at,
      e.actor_label
    FROM admission_application_events e
    INNER JOIN admission_applications a ON a.id = e.application_id
    WHERE e.school_id = ${school.id}
      AND e.kind IN (${eventKindsSql})
      AND (e.visibility = 'parent_visible' OR e.kind IN (${eventKindsSql}))
  `
  if (query.academicYearId) {
    unionSql = sql`${unionSql} AND a.academic_year_id = ${query.academicYearId}`
  }
  if (query.gradeId) {
    unionSql = sql`${unionSql} AND a.grade_id = ${query.gradeId}`
  }
  if (from) {
    unionSql = sql`${unionSql} AND e.created_at >= ${from}`
  }
  if (to) {
    unionSql = sql`${unionSql} AND e.created_at <= ${to}`
  }

  if (canEnquiries) {
    let enquiryUnion = sql`
      UNION ALL
      SELECT
        en.id::text,
        CASE WHEN en.channel = 'parent_query' THEN 'parent_query_received' ELSE 'public_enquiry_received' END,
        CASE WHEN en.channel = 'parent_query' THEN 'Parent query submitted' ELSE 'Public enquiry received' END,
        en.reference_number,
        en.application_id::text,
        en.id::text,
        en.created_at,
        NULL::text
      FROM admission_enquiries en
      WHERE en.school_id = ${school.id}
    `
    if (yearScope) {
      enquiryUnion = sql`${enquiryUnion} AND en.created_at >= ${`${yearScope.enquiryFrom}T00:00:00.000Z`}::timestamptz`
      enquiryUnion = sql`${enquiryUnion} AND en.created_at <= ${`${yearScope.enquiryTo}T23:59:59.999Z`}::timestamptz`
    }
    if (from) {
      enquiryUnion = sql`${enquiryUnion} AND en.created_at >= ${from}`
    }
    if (to) {
      enquiryUnion = sql`${enquiryUnion} AND en.created_at <= ${to}`
    }
    unionSql = sql`${unionSql} ${enquiryUnion}`
  }

  const [countRow] = await db.execute<{ count: number }>(
    sql`SELECT count(*)::int AS count FROM (${unionSql}) AS activity_union`,
  )
  const total = countRow?.count ?? 0

  const rows = await db.execute<ActivityRow>(
    sql`
      SELECT * FROM (${unionSql}) AS activity_union
      ORDER BY occurred_at DESC
      LIMIT ${pageSize}
      OFFSET ${offset}
    `,
  )
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  return {
    items: rows.map((row) => ({
      id: row.id,
      kind: row.activity_kind,
      description: row.description,
      reference: row.reference,
      applicationId: row.application_id,
      enquiryId: row.enquiry_id,
      occurredAt: new Date(row.occurred_at).toISOString(),
      actorLabel: row.actor_label,
    })),
    pagination: { page, pageSize, total, totalPages },
  }
}