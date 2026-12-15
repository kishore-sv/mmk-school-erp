"use client"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useState } from "react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { IconArrowRight, IconRefresh } from "@tabler/icons-react"

import { useAuthorization } from "@/components/authorization-provider"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { BackendRequiredBanner } from "@/features/admission-management/backend-required-banner"
import { useAdmissionApiAvailability } from "@/features/admission-management/use-admission-api-availability"
import { useAcademicScope } from "@/features/examination/use-academic-scope"
import {
  getAdmissionDashboard,
  listAdmissionDashboardActivity,
  type AdmissionDashboardActivityResponse,
  type AdmissionDashboardResponse,
} from "@/lib/admissions/api"
import { academicYearSelectLabel } from "@/lib/academic-year-select-label"
import { formatDisplayDate, formatDisplayDateTime } from "@/lib/format-display-date"
import { formatInr } from "@/lib/money"
import { notifyApiFailure } from "@/lib/notify"

const CHART_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
]

const STATUS_LABELS: Record<string, string> = {
  submitted: "Submitted",
  under_review: "Under review",
  correction_required: "Correction required",
  accepted: "Accepted",
  rejected: "Rejected",
  enrolled: "Enrolled",
}

type TrendGranularity = "daily" | "weekly" | "monthly"

export function AdmissionsDashboard() {
  const scope = useAcademicScope()
  const { authorization } = useAuthorization()
  const { state: apiState, refresh: refreshApiProbe } = useAdmissionApiAvailability()
  const apiAvailable = apiState === "available"

  const [dashboard, setDashboard] = useState<AdmissionDashboardResponse | null>(null)
  const [activity, setActivity] = useState<AdmissionDashboardActivityResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [activityLoading, setActivityLoading] = useState(false)
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [gradeId, setGradeId] = useState("")
  const [trendGranularity, setTrendGranularity] = useState<TrendGranularity>("daily")
  const [activityPage, setActivityPage] = useState(1)

  const canApplications = authorization?.pages["admission.applications"]?.read ?? authorization?.isSuperAdmin
  const canEnquiries = authorization?.pages["admission.enquiries"]?.read ?? authorization?.isSuperAdmin
  const canEnrollment = authorization?.pages["student.enrollment"]?.read ?? authorization?.isSuperAdmin

  const filterQuery = useMemo(
    () => ({
      academicYearId: scope.academicYearId || undefined,
      gradeId: gradeId || undefined,
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
      trendGranularity,
    }),
    [scope.academicYearId, gradeId, fromDate, toDate, trendGranularity],
  )

  const loadDashboard = useCallback(async () => {
    if (!apiAvailable || !scope.academicYearId) {
      setDashboard(null)
      return
    }
    setLoading(true)
    try {
      const res = await getAdmissionDashboard(filterQuery)
      setDashboard(res)
    } catch (error) {
      notifyApiFailure(error, "Admission dashboard could not be loaded.")
    } finally {
      setLoading(false)
    }
  }, [apiAvailable, filterQuery, scope.academicYearId])

  const loadActivity = useCallback(async () => {
    if (!apiAvailable || !scope.academicYearId) {
      setActivity(null)
      return
    }
    setActivityLoading(true)
    try {
      const res = await listAdmissionDashboardActivity({
        ...filterQuery,
        page: String(activityPage),
        pageSize: "15",
      })
      setActivity(res)
    } catch (error) {
      notifyApiFailure(error, "Recent activity could not be loaded.")
    } finally {
      setActivityLoading(false)
    }
  }, [activityPage, apiAvailable, filterQuery, scope.academicYearId])

  useEffect(() => {
    setActivityPage(1)
  }, [scope.academicYearId, gradeId, fromDate, toDate])

  useEffect(() => {
    void loadDashboard()
  }, [loadDashboard])

  useEffect(() => {
    void loadActivity()
  }, [loadActivity])

  const yearLabel = scope.years.find((y) => y.id === scope.academicYearId)

  if (!canApplications) {
    return (
      <p className="text-muted-foreground text-sm">
        You do not have permission to view admission analytics.
      </p>
    )
  }

  return (
    <div className="space-y-6">
      {apiAvailable ? null : (
        <BackendRequiredBanner onRetry={() => void refreshApiProbe()} />
      )}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FilterField label="Academic year" id="dash-year">
            <select
              id="dash-year"
              className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
              value={scope.academicYearId}
              onChange={(e) => scope.setAcademicYearId(e.target.value)}
            >
              <option value="">Choose academic year</option>
              {scope.years.map((year) => (
                <option key={year.id} value={year.id}>
                  {academicYearSelectLabel(year)}
                </option>
              ))}
            </select>
          </FilterField>
          <FilterField label="Applied class" id="dash-grade">
            <select
              id="dash-grade"
              className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
              value={gradeId}
              onChange={(e) => setGradeId(e.target.value)}
            >
              <option value="">All classes</option>
              {scope.grades.map((grade) => (
                <option key={grade.id} value={grade.id}>
                  {grade.name}
                </option>
              ))}
            </select>
          </FilterField>
          <FilterField label="From date" id="dash-from">
            <input
              id="dash-from"
              type="date"
              className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </FilterField>
          <FilterField label="To date" id="dash-to">
            <input
              id="dash-to"
              type="date"
              className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </FilterField>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading || !scope.academicYearId}
            onClick={() => {
              void loadDashboard()
              void loadActivity()
            }}
          >
            <IconRefresh className="size-4" />
            Refresh
          </Button>
          {dashboard ? (
            <p className="text-muted-foreground text-xs">
              Updated {formatDisplayDateTime(dashboard.generatedAt)}
            </p>
          ) : null}
        </div>
      </div>

      {!scope.academicYearId ? (
        <p className="text-muted-foreground text-sm">Choose an academic year to view admission analytics.</p>
      ) : loading && !dashboard ? (
        <DashboardSkeleton />
      ) : !dashboard ? (
        <p className="text-muted-foreground text-sm">No dashboard data available.</p>
      ) : (
        <>
          <SummaryGrid
            summary={dashboard.summary}
            yearHint={yearLabel ? academicYearSelectLabel(yearLabel) : ""}
          />

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Application status</CardTitle>
                <CardDescription>Each application is counted once by its current status.</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={dashboard.statusDistribution.map((row) => ({
                      name: STATUS_LABELS[row.status] ?? row.status,
                      count: row.count,
                      percentage: row.percentage,
                    }))}
                    layout="vertical"
                    margin={{ left: 8, right: 16 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis type="number" allowDecimals={false} />
                    <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 12 }} />
                    <Tooltip
                      formatter={(value, _name, item) => [
                        `${value} (${(item.payload as { percentage: number }).percentage}%)`,
                        "Applications",
                      ]}
                    />
                    <Bar dataKey="count" radius={4}>
                      {dashboard.statusDistribution.map((_, index) => (
                        <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Submission trends</CardTitle>
                  <CardDescription>Applications by submission date ({dashboard.timezone}).</CardDescription>
                </div>
                <select
                  className="border-input bg-background h-8 rounded-md border px-2 text-xs"
                  value={trendGranularity}
                  onChange={(e) => setTrendGranularity(e.target.value as TrendGranularity)}
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </CardHeader>
              <CardContent className="h-72">
                {dashboard.applicationTrends.length === 0 ? (
                  <p className="text-muted-foreground text-sm">No submissions in this period.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={dashboard.applicationTrends}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                      <XAxis
                        dataKey="period"
                        tickFormatter={(v) => formatDisplayDate(v)}
                        tick={{ fontSize: 11 }}
                      />
                      <YAxis allowDecimals={false} width={32} />
                      <Tooltip
                        labelFormatter={(v) => formatDisplayDate(String(v))}
                        formatter={(value) => [value, "Submitted"]}
                      />
                      <Line
                        type="monotone"
                        dataKey="count"
                        stroke="var(--chart-1)"
                        strokeWidth={2}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Class-wise applications</CardTitle>
              <CardDescription>Grouped by your configured grades (classes).</CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Class</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Accepted</TableHead>
                    <TableHead className="text-right">Rejected</TableHead>
                    <TableHead className="text-right">Pending</TableHead>
                    <TableHead className="text-right">Enrolled</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dashboard.classWise.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-muted-foreground text-sm">
                        No applications for the selected filters.
                      </TableCell>
                    </TableRow>
                  ) : (
                    dashboard.classWise.map((row) => (
                      <TableRow key={row.gradeId}>
                        <TableCell>{row.gradeName}</TableCell>
                        <TableCell className="text-right">{row.total}</TableCell>
                        <TableCell className="text-right">{row.accepted}</TableCell>
                        <TableCell className="text-right">{row.rejected}</TableCell>
                        <TableCell className="text-right">{row.pending}</TableCell>
                        <TableCell className="text-right">{row.enrolled}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Admission funnel</CardTitle>
              <CardDescription>
                Draft applications are not counted as submitted. Rejected applications do not advance conversion to
                enrolled.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {dashboard.admissionFunnel.map((stage) => (
                <div
                  key={stage.stage}
                  className="flex flex-col gap-1 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-medium text-sm">{stage.label}</p>
                    {stage.conversionFromPrevious != null ? (
                      <p className="text-muted-foreground text-xs">
                        {stage.conversionFromPrevious}% from previous stage
                      </p>
                    ) : null}
                  </div>
                  <p className="text-2xl font-semibold tabular-nums">{stage.count}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <PendingTasksSection
            tasks={dashboard.pendingTasks}
            canEnquiries={Boolean(canEnquiries)}
            canEnrollment={Boolean(canEnrollment)}
            showPayments={
              dashboard.paymentAnalytics !== null &&
              dashboard.paymentAnalytics.enabled === true
            }
          />

          {canEnrollment && dashboard.visibility.enrollment ? (
            <Card>
              <CardHeader>
                <CardTitle>Enrollment</CardTitle>
                <CardDescription>Accepted applications through to enrolled students.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <MetricCard title="Accepted (incl. enrolled)" value={String(dashboard.enrollmentAnalytics.acceptedApplications)} />
                <MetricCard title="Pending enrollment" value={String(dashboard.enrollmentAnalytics.pendingEnrollment)} />
                <MetricCard title="Enrolled" value={String(dashboard.enrollmentAnalytics.enrolledStudents)} />
                <MetricCard
                  title="Enrollment conversion"
                  value={`${dashboard.enrollmentAnalytics.conversionRate}%`}
                />
              </CardContent>
            </Card>
          ) : null}

          {canEnquiries && dashboard.enquiryAnalytics ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <EnquiryCard title="Parent queries" stats={dashboard.enquiryAnalytics.parentQueries} />
              <EnquiryCard
                title="Public contact enquiries"
                stats={dashboard.enquiryAnalytics.publicContact}
                excludeWaiting
              />
            </div>
          ) : null}

          {dashboard.paymentAnalytics?.enabled ? (
            <Card>
              <CardHeader>
                <CardTitle>Application fee payments</CardTitle>
                <CardDescription>Based on confirmed payment transactions.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <MetricCard title="Successful payments" value={String(dashboard.paymentAnalytics.successfulCount)} />
                <MetricCard title="Pending" value={String(dashboard.paymentAnalytics.pendingCount)} />
                <MetricCard title="Failed" value={String(dashboard.paymentAnalytics.failedCount)} />
                <MetricCard title="Collected" value={formatInr(dashboard.paymentAnalytics.collectedPaise)} />
                <MetricCard title="Refunds" value={formatInr(dashboard.paymentAnalytics.refundPaise)} />
                <MetricCard title="Net collected" value={formatInr(dashboard.paymentAnalytics.netCollectedPaise)} />
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Recent activity</CardTitle>
              <CardDescription>Admission events and enquiries in chronological order.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {activityLoading && !activity ? (
                <p className="text-muted-foreground text-sm">Loading activity…</p>
              ) : !activity || activity.items.length === 0 ? (
                <p className="text-muted-foreground text-sm">No recent activity for these filters.</p>
              ) : (
                <ul className="divide-y">
                  {activity.items.map((item) => (
                    <li key={`${item.kind}-${item.id}`} className="flex flex-col gap-1 py-3 sm:flex-row sm:justify-between">
                      <div className="space-y-1">
                        <p className="text-sm">{item.description}</p>
                        <p className="text-muted-foreground text-xs">
                          {item.reference}
                          {item.actorLabel ? ` · ${item.actorLabel}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <time className="text-muted-foreground text-xs whitespace-nowrap">
                          {formatDisplayDateTime(item.occurredAt)}
                        </time>
                        {item.applicationId ? (
                          <Link
                            href={`/admission-management/applications/${item.applicationId}`}
                            className="text-primary text-xs hover:underline"
                          >
                            View
                          </Link>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {activity && activity.pagination.totalPages > 1 ? (
                <Pagination>
                  <PaginationContent>
                    <PaginationItem>
                      <PaginationPrevious
                        href="#"
                        onClick={(e) => {
                          e.preventDefault()
                          setActivityPage((p) => Math.max(1, p - 1))
                        }}
                        aria-disabled={activityPage <= 1}
                      />
                    </PaginationItem>
                    <PaginationItem>
                      <span className="text-muted-foreground px-2 text-xs">
                        Page {activity.pagination.page} of {activity.pagination.totalPages}
                      </span>
                    </PaginationItem>
                    <PaginationItem>
                      <PaginationNext
                        href="#"
                        onClick={(e) => {
                          e.preventDefault()
                          setActivityPage((p) => Math.min(activity.pagination.totalPages, p + 1))
                        }}
                        aria-disabled={activityPage >= activity.pagination.totalPages}
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              ) : null}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}

function FilterField({
  label,
  id,
  children,
}: {
  label: string
  id: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  )
}

function MetricCard({ title, value, hint }: { title: string; value: string; hint?: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-muted-foreground text-sm font-normal">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold tracking-tight">{value}</p>
        {hint ? <p className="text-muted-foreground mt-1 text-xs">{hint}</p> : null}
      </CardContent>
    </Card>
  )
}

function SummaryGrid({
  summary,
  yearHint,
}: {
  summary: AdmissionDashboardResponse["summary"]
  yearHint: string
}) {
  const cards: Array<{ title: string; value: string; href?: string }> = [
    { title: "Total applications", value: String(summary.totalApplications) },
    { title: "New (submitted)", value: String(summary.newApplications), href: "/admission-management/applications?tab=submitted" },
    { title: "Under review", value: String(summary.underReviewApplications), href: "/admission-management/applications?tab=under_review" },
    { title: "Correction required", value: String(summary.correctionRequiredApplications), href: "/admission-management/applications?tab=correction_required" },
    { title: "Accepted", value: String(summary.acceptedApplications), href: "/admission-management/applications?tab=accepted" },
    { title: "Rejected", value: String(summary.rejectedApplications), href: "/admission-management/applications?tab=rejected" },
    { title: "Enrolled", value: String(summary.enrolledStudents) },
    { title: "Pending enrollment", value: String(summary.pendingEnrollment), href: "/student-management/enrollment?tab=pending" },
    { title: "Total enquiries", value: String(summary.totalAdmissionEnquiries), href: "/admission-management/enquiries" },
  ]

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
      {cards.map((card) =>
        card.href ? (
          <Link key={card.title} href={card.href} className="block transition-opacity hover:opacity-90">
            <MetricCard title={card.title} value={card.value} hint={yearHint} />
          </Link>
        ) : (
          <MetricCard key={card.title} title={card.title} value={card.value} hint={yearHint} />
        ),
      )}
    </div>
  )
}

function PendingTasksSection({
  tasks,
  canEnquiries,
  canEnrollment,
  showPayments,
}: {
  tasks: AdmissionDashboardResponse["pendingTasks"]
  canEnquiries: boolean
  canEnrollment: boolean
  showPayments: boolean
}) {
  const items: Array<{ label: string; count: number; href: string }> = [
    { label: "New applications awaiting review", count: tasks.awaitingReview, href: "/admission-management/applications?tab=submitted" },
    { label: "Applications pending correction", count: tasks.pendingCorrection, href: "/admission-management/applications?tab=correction_required" },
    { label: "Overdue correction deadlines", count: tasks.overdueCorrection, href: "/admission-management/applications?tab=correction_required" },
    ...(canEnrollment
      ? [{ label: "Accepted awaiting enrollment", count: tasks.awaitingEnrollment, href: "/student-management/enrollment?tab=pending" }]
      : []),
    ...(canEnquiries
      ? [
          { label: "Open parent queries", count: tasks.parentQueriesOpen, href: "/admission-management/enquiries?tab=parent_query" },
          { label: "Open public enquiries", count: tasks.publicEnquiriesOpen, href: "/admission-management/enquiries?tab=public_contact" },
        ]
      : []),
    ...(showPayments
      ? [{ label: "Payment issues", count: tasks.paymentAttention, href: "/admission-management/applications?tab=all" }]
      : []),
    ...(canEnrollment
      ? [{ label: "Enrollment failures", count: tasks.enrollmentFailures, href: "/student-management/enrollment?tab=pending" }]
      : []),
  ].filter((item) => item.count > 0)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Attention required</CardTitle>
        <CardDescription>Open items only-resolved work is excluded from counts.</CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-muted-foreground text-sm">Nothing needs attention right now.</p>
        ) : (
          <ul className="space-y-2">
            {items.map((item) => (
              <li key={item.label}>
                <Link
                  href={item.href}
                  className="hover:bg-muted/50 flex items-center justify-between rounded-md border px-3 py-2 text-sm transition-colors"
                >
                  <span>
                    {item.label} · <span className="font-semibold tabular-nums">{item.count}</span>
                  </span>
                  <IconArrowRight className="text-muted-foreground size-4" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function EnquiryCard({
  title,
  stats,
  excludeWaiting,
}: {
  title: string
  stats: Record<string, number>
  excludeWaiting?: boolean
}) {
  const rows = [
    { label: "Total", key: "total" },
    { label: "Open", key: "open" },
    { label: "In progress", key: "in_progress" },
    { label: "Waiting for parent", key: "waiting_for_parent" },
    { label: "Resolved", key: "resolved" },
  ].filter((row) => !(excludeWaiting && row.key === "waiting_for_parent"))

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {rows.map((row) => (
          <div key={row.key}>
            <p className="text-muted-foreground text-xs">{row.label}</p>
            <p className="text-lg font-semibold tabular-nums">{stats[row.key] ?? 0}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function DashboardSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Card key={i}>
          <CardHeader className="pb-2">
            <div className="bg-muted h-4 w-24 animate-pulse rounded" />
          </CardHeader>
          <CardContent>
            <div className="bg-muted h-8 w-16 animate-pulse rounded" />
          </CardContent>
        </Card>
      ))}
    </div>
  )
}