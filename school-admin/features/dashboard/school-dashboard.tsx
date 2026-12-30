"use client"

import Link from "next/link"
import { useEffect, useMemo, useState, type ReactNode } from "react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuthorization } from "@/components/authorization-provider"
import { useFeatureEntitlements } from "@/components/feature-entitlements-provider"
import { api } from "@/lib/api"
import { formatDisplayDateLong } from "@/lib/format-display-date"
import { formatInr } from "@/lib/money"
import { notifyApiFailure } from "@/lib/notify"
import {
  IconAlertTriangle,
  IconBus,
  IconCash,
  IconChevronDown,
  IconCircleCheck,
  IconCircleDashed,
  IconClipboardCheck,
  IconUserPlus,
} from "@tabler/icons-react"

type AcademicYear = { id: string; name: string; code: string; status: string }
type Profile = { name: string; schoolCode: string; logoUrl: string | null }

function schoolInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "S"
  const first = parts[0]?.[0] ?? ""
  const second = parts.length > 1 ? (parts[1]?.[0] ?? "") : (parts[0]?.[1] ?? "")
  return `${first}${second}`.toUpperCase()
}

type DashboardOperations = {
  date: string
  alerts: Array<{
    id: string
    severity: "warning" | "info"
    title: string
    detail: string | null
    href: string
  }>
  attendance: {
    schoolDay: boolean
    blockReason: string | null
    sectionsTotal: number
    sectionsSubmitted: number
    sectionsDraft: number
    sectionsNotStarted: number
    teacherSubmitted: boolean
    teacherDraft: boolean
    studentsMarked: number
    present: number
    absent: number
    late: number
    halfDay: number
    leave: number
    excused: number
  } | null
  admissions: {
    applicationsAwaitingReview: number
    correctionsPending: number
    correctionsOverdue: number
    awaitingEnrollment: number
    openEnquiries: number
    submittedToday: number
  } | null
  fees: {
    collectedTodayPaise: number
    paymentsTodayCount: number
    outstandingPaise: number
    activeAssignments: number
  } | null
  transport: {
    activeRoutes: number
    activeVehicles: number
  } | null
  students: {
    activeEnrollments: number
  } | null
}

type Summary = {
  profile: Profile | null
  activeYear: AcademicYear | null
  gradeCount: number
  sectionCount: number
  subjectCount: number
  workingDayCount: number
  operations: DashboardOperations
}

/** The API returns totals by role permission; also drop modules this school does not have. */
function filterOperationsByFeatures(
  operations: DashboardOperations,
  isRouteEnabled: (href: string) => boolean,
): DashboardOperations {
  return {
    ...operations,
    alerts: operations.alerts.filter((alert) => isRouteEnabled(alert.href)),
    attendance: isRouteEnabled("/attendance-management") ? operations.attendance : null,
    admissions: isRouteEnabled("/admission-management") ? operations.admissions : null,
    fees: isRouteEnabled("/fee-management") ? operations.fees : null,
    transport: isRouteEnabled("/transport-management") ? operations.transport : null,
  }
}

function DashboardSkeleton() {
  return (
    <div className="flex max-w-5xl flex-col gap-6" aria-busy="true" aria-label="Loading dashboard">
      <Skeleton className="h-24 w-full" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} className="h-28 w-full" />
        ))}
      </div>
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  )
}

export function SchoolDashboard() {
  const { canRead } = useAuthorization()
  const [loading, setLoading] = useState(true)
  const { isRouteEnabled } = useFeatureEntitlements()
  // null until the user toggles it; until then it is open only while setup is incomplete.
  const [checklistToggled, setChecklistOpen] = useState<boolean | null>(null)
  const [summary, setSummary] = useState<Summary>({
    profile: null,
    activeYear: null,
    gradeCount: 0,
    sectionCount: 0,
    subjectCount: 0,
    workingDayCount: 0,
    operations: {
      date: "",
      alerts: [],
      attendance: null,
      admissions: null,
      fees: null,
      transport: null,
      students: null,
    },
  })

  useEffect(() => {
    void (async () => {
      setLoading(true)
      try {
        const { summary: data } = await api<{ summary: Summary }>("/dashboard/summary")
        setSummary((current) => ({
          ...data,
          operations: data.operations ?? current.operations,
        }))
      } catch (caught) {
        notifyApiFailure(caught, "Dashboard could not be loaded")
      } finally {
        setLoading(false)
      }
    })()
  }, [])

  const checklist = useMemo(() => {
    const { activeYear, gradeCount, sectionCount, subjectCount, workingDayCount } = summary
    return [
      {
        label: "Active academic year",
        done: activeYear !== null,
        href: "/school-setup/academic-years",
        hint: activeYear ? `${activeYear.name} (${activeYear.code})` : "Set one year as active",
      },
      {
        label: "Working week",
        done: workingDayCount > 0,
        href: "/school-setup/working-days",
        hint:
          workingDayCount > 0
            ? `${workingDayCount} working day${workingDayCount === 1 ? "" : "s"} per week`
            : "Choose which days the school operates",
      },
      {
        label: "Grades (classes)",
        done: gradeCount > 0,
        href: "/academic-management/classes",
        hint: gradeCount > 0 ? `${gradeCount} grade${gradeCount === 1 ? "" : "s"}` : "Add class levels",
      },
      {
        label: "Sections",
        done: sectionCount > 0,
        href: "/academic-management/classes",
        hint: sectionCount > 0 ? `${sectionCount} section${sectionCount === 1 ? "" : "s"}` : "Needs an active year",
      },
      {
        label: "Subject catalogue",
        done: subjectCount > 0,
        href: "/academic-management/subjects",
        hint: subjectCount > 0 ? `${subjectCount} subject${subjectCount === 1 ? "" : "s"}` : "Add subjects",
      },
    ]
  }, [summary])

  const setupComplete = checklist.every((item) => item.done)
  const completedStepCount = checklist.filter((item) => item.done).length

  const checklistOpen = checklistToggled ?? !setupComplete

  const operations = useMemo(
    () => filterOperationsByFeatures(summary.operations, isRouteEnabled),
    [summary.operations, isRouteEnabled],
  )

  const metricCards = [
    ["Active year", summary.activeYear?.name ?? "None"],
    ["Grades", String(summary.gradeCount)],
    ["Sections", String(summary.sectionCount)],
    ["Subjects", String(summary.subjectCount)],
  ]

  if (loading) {
    return <DashboardSkeleton />
  }

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <div className="flex items-center shadow-sm gap-4 rounded-lg border bg-muted/30 p-4 text-sm">
        <Avatar className="size-14">
          {summary.profile?.logoUrl ? (
            <AvatarImage src={summary.profile.logoUrl} alt="" />
          ) : null}
          <AvatarFallback>{schoolInitials(summary.profile?.name ?? "School")}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="font-medium">
            {summary.profile ? summary.profile.name : "Your school"}
            {summary.profile?.schoolCode ? (
              <span className="text-muted-foreground ml-2 font-normal">({summary.profile.schoolCode})</span>
            ) : null}
          </p>
          <p className="text-muted-foreground mt-1">
            {setupComplete
              ? "Core setup is complete. Use the operations overview below for today’s activity."
              : "Finish the setup checklist below so timetables, enrollment, and reports can use consistent defaults."}
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metricCards.map(([label, value]) => (
          <Card key={label}>
            <CardHeader className="pb-2">
              <CardTitle className="text-muted-foreground text-sm font-medium">{label}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-semibold tabular-nums">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Collapsible
        open={checklistOpen}
        onOpenChange={setChecklistOpen}
        className="group/collapsible"
      >
        <Card>
          <CollapsibleTrigger className="w-full cursor-pointer text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 rounded-t-xl">
            <CardHeader className="flex flex-row items-start gap-3 space-y-0 pb-3">
              <div className="min-w-0 flex-1 space-y-1.5">
                <CardTitle className="text-base">Setup checklist</CardTitle>
                <CardDescription>
                  {setupComplete
                      ? "All recommended steps are done. Expand to review each step."
                      : `${completedStepCount} of ${checklist.length} recommended steps complete`}
                </CardDescription>
              </div>
              {setupComplete && !checklistOpen ? (
                <IconCircleCheck className="mt-0.5 size-5 shrink-0 text-green-600" aria-hidden />
              ) : null}
              <IconChevronDown
                className="text-muted-foreground mt-1 size-5 shrink-0 transition-transform duration-200 group-data-open/collapsible:rotate-180"
                aria-hidden
              />
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="pt-0">
              <ul className="flex flex-col gap-3">
                {checklist.map((item) => {
                  const accessible = canRead(item.href)
                  const rowClass =
                    "flex items-start gap-3 rounded-lg border p-3 " +
                    (accessible ? "hover:bg-muted/50 transition-colors" : "opacity-70")
                  const body = (
                    <>
                      {item.done ? (
                        <IconCircleCheck className="mt-0.5 size-5 shrink-0 text-green-600" aria-hidden />
                      ) : (
                        <IconCircleDashed className="text-muted-foreground mt-0.5 size-5 shrink-0" aria-hidden />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">{item.label}</span>
                        <span className="text-muted-foreground mt-0.5 block text-sm">
                          {item.hint}
                          {!accessible ? " · Ask a super admin for access to open this step" : null}
                        </span>
                      </span>
                    </>
                  )
                  return (
                    <li key={item.label}>
                      {accessible ? (
                        <Link href={item.href} className={rowClass}>
                          {body}
                        </Link>
                      ) : (
                        <div className={rowClass}>{body}</div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      <OperationsOverview operations={operations} canRead={canRead} />
    </div>
  )
}

function OperationsOverview({
  operations,
  canRead,
}: {
  operations: DashboardOperations
  canRead: (href: string) => boolean
}) {
  const dateLabel = operations.date ? formatDisplayDateLong(operations.date) : "Today"
  const hasModuleData =
    operations.attendance !== null ||
    operations.admissions !== null ||
    operations.fees !== null ||
    operations.transport !== null

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-base font-semibold">Operations overview</h2>
        <p className="text-muted-foreground text-sm">
          Daily totals and alerts for {dateLabel}
        </p>
      </div>

      {operations.alerts.length > 0 ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Alerts</CardTitle>
            <CardDescription>Items that may need attention today</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-2">
              {operations.alerts.map((alert) => (
                <li key={alert.id}>
                  {canRead(alert.href) ? (
                    <Link
                      href={alert.href}
                      className="hover:bg-muted/50 flex gap-3 rounded-lg border p-3 transition-colors"
                    >
                      <AlertRow alert={alert} />
                    </Link>
                  ) : (
                    <div className="flex gap-3 rounded-lg border p-3 opacity-80">
                      <AlertRow alert={alert} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      {!hasModuleData ? (
        <Card className="border-dashed">
          <CardContent className="text-muted-foreground py-6 text-sm">
            No operations data is available for your role, or an active academic year is required.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {operations.attendance ? (
            <OperationModuleCard
              title="Attendance today"
              icon={<IconClipboardCheck className="size-5" aria-hidden />}
              href="/attendance-management/students"
              canOpen={canRead("/attendance-management/students")}
            >
              {operations.attendance.schoolDay ? (
                <div className="space-y-3 text-sm">
                  <div className="flex flex-wrap gap-2">
                    <MetricPill label="Sections submitted" value={operations.attendance.sectionsSubmitted} />
                    <MetricPill label="Pending" value={operations.attendance.sectionsNotStarted + operations.attendance.sectionsDraft} accent="warning" />
                    <MetricPill label="Students marked" value={operations.attendance.studentsMarked} />
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <Stat label="Present" value={operations.attendance.present} />
                    <Stat label="Absent" value={operations.attendance.absent} />
                    <Stat label="Late" value={operations.attendance.late} />
                    <Stat label="Leave / excused" value={operations.attendance.leave + operations.attendance.excused} />
                  </div>
                  <p className="text-muted-foreground text-xs">
                    Teacher register:{" "}
                    {operations.attendance.teacherSubmitted
                      ? "Submitted"
                      : operations.attendance.teacherDraft
                        ? "Draft"
                        : "Not started"}
                  </p>
                </div>
              ) : (
                <p className="text-muted-foreground text-sm">
                  {operations.attendance.blockReason ?? "Attendance is not recorded on non-working or holiday days."}
                </p>
              )}
            </OperationModuleCard>
          ) : null}

          {operations.admissions ? (
            <OperationModuleCard
              title="Admissions"
              icon={<IconUserPlus className="size-5" aria-hidden />}
              href="/admission-management/dashboard"
              canOpen={canRead("/admission-management/dashboard")}
            >
              <div className="grid grid-cols-2 gap-3 text-sm">
                <Stat label="Submitted today" value={operations.admissions.submittedToday} />
                <Stat label="Awaiting review" value={operations.admissions.applicationsAwaitingReview} />
                <Stat label="Corrections pending" value={operations.admissions.correctionsPending} />
                <Stat label="Pending enrollment" value={operations.admissions.awaitingEnrollment} />
              </div>
              {operations.admissions.openEnquiries > 0 ? (
                <p className="text-muted-foreground mt-3 text-xs">
                  {operations.admissions.openEnquiries} open enquir
                  {operations.admissions.openEnquiries === 1 ? "y" : "ies"}
                </p>
              ) : null}
            </OperationModuleCard>
          ) : null}

          {operations.fees ? (
            <OperationModuleCard
              title="Fees"
              icon={<IconCash className="size-5" aria-hidden />}
              href="/fee-management/collections"
              canOpen={canRead("/fee-management/collections")}
            >
              <div className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-muted-foreground text-xs">Collected today</p>
                  <p className="text-lg font-semibold tabular-nums">{formatInr(operations.fees.collectedTodayPaise)}</p>
                  <p className="text-muted-foreground text-xs">
                    {operations.fees.paymentsTodayCount} payment
                    {operations.fees.paymentsTodayCount === 1 ? "" : "s"}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground text-xs">Outstanding (active year)</p>
                  <p className="text-lg font-semibold tabular-nums">{formatInr(operations.fees.outstandingPaise)}</p>
                  <p className="text-muted-foreground text-xs">
                    {operations.fees.activeAssignments} active assignment
                    {operations.fees.activeAssignments === 1 ? "" : "s"}
                  </p>
                </div>
              </div>
            </OperationModuleCard>
          ) : null}

          {operations.transport ? (
            <OperationModuleCard
              title="Transport"
              icon={<IconBus className="size-5" aria-hidden />}
              href="/transport-management/routes"
              canOpen={canRead("/transport-management/routes")}
            >
              <div className="grid grid-cols-2 gap-3 text-sm">
                <Stat label="Active routes" value={operations.transport.activeRoutes} />
                <Stat label="Active vehicles" value={operations.transport.activeVehicles} />
              </div>
            </OperationModuleCard>
          ) : null}
        </div>
      )}

      {operations.students ? (
        <p className="text-muted-foreground text-sm">
          {operations.students.activeEnrollments} active student enrollment
          {operations.students.activeEnrollments === 1 ? "" : "s"} in the active academic year.
        </p>
      ) : null}
    </section>
  )
}

function AlertRow({ alert }: { alert: DashboardOperations["alerts"][number] }) {
  return (
    <>
      <IconAlertTriangle
        className={`mt-0.5 size-5 shrink-0 ${alert.severity === "warning" ? "text-amber-600" : "text-muted-foreground"}`}
        aria-hidden
      />
      <span className="min-w-0 flex-1">
        <span className="font-medium">{alert.title}</span>
        {alert.detail ? <span className="text-muted-foreground mt-0.5 block text-sm">{alert.detail}</span> : null}
      </span>
      <Badge variant={alert.severity === "warning" ? "secondary" : "outline"} className="shrink-0">
        {alert.severity === "warning" ? "Action" : "Info"}
      </Badge>
    </>
  )
}

function OperationModuleCard({
  title,
  icon,
  href,
  canOpen,
  children,
}: {
  title: string
  icon: ReactNode
  href: string
  canOpen: boolean
  children: React.ReactNode
}) {
  const header = (
    <CardHeader className="flex flex-row items-center gap-2 space-y-0 pb-2">
      <span className="text-primary">{icon}</span>
      <CardTitle className="text-base">{title}</CardTitle>
    </CardHeader>
  )

  if (canOpen) {
    return (
      <Card className="transition-colors hover:bg-muted/20">
        <Link href={href} className="block">
          {header}
          <CardContent>{children}</CardContent>
        </Link>
      </Card>
    )
  }

  return (
    <Card>
      {header}
      <CardContent>{children}</CardContent>
    </Card>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className="text-lg font-semibold tabular-nums">{value}</p>
    </div>
  )
}

function MetricPill({
  label,
  value,
  accent,
}: {
  label: string
  value: number
  accent?: "warning"
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
        accent === "warning" && value > 0 ? "border-amber-500/40 bg-amber-500/10" : ""
      }`}
    >
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold tabular-nums">{value}</span>
    </span>
  )
}