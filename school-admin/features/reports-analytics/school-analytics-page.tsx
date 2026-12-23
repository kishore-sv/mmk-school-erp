"use client"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { IconArrowRight, IconRefresh } from "@tabler/icons-react"

import { ListEmptyState } from "@/components/list-empty-state"
import { useAuthorization } from "@/components/authorization-provider"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAcademicScope } from "@/features/examination/use-academic-scope"
import {
  getAnalyticsAdmissions,
  getAnalyticsAttendance,
  getAnalyticsExaminations,
  getAnalyticsOverview,
  getAnalyticsStudents,
  getAnalyticsTeachers,
  type AnalyticsAdmissionsResponse,
  type AnalyticsAttendanceResponse,
  type AnalyticsExaminationsResponse,
  type AnalyticsOverviewResponse,
  type AnalyticsQuery,
  type AnalyticsStudentsResponse,
  type AnalyticsTeachersResponse,
} from "@/lib/analytics/api"
import { academicYearSelectLabel } from "@/lib/academic-year-select-label"
import { formatDisplayDate, formatDisplayDateTime } from "@/lib/format-display-date"
import { notifyApiFailure } from "@/lib/notify"

import {
  AnalyticsBarChart,
  AnalyticsDonutChart,
  AnalyticsHorizontalBarChart,
  AnalyticsLineChart,
  analyticsChartConfig,
} from "./analytics-chart-primitives"

type AnalyticsTab = "overview" | "students" | "attendance" | "teachers" | "admissions" | "examinations"

type DatePreset = "today" | "last_7" | "last_30" | "this_month" | "academic_year" | "custom"

function isoTodayLocal(): string {
  return new Date().toISOString().slice(0, 10)
}

function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number)
  const date = new Date(Date.UTC(y!, (m ?? 1) - 1, d ?? 1))
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

function presetBounds(
  preset: DatePreset,
  year: { startDate: string; endDate: string } | undefined,
): { fromDate: string; toDate: string } | null {
  const today = isoTodayLocal()
  if (preset === "custom") {
    return null
  }
  if (preset === "today") {
    return { fromDate: today, toDate: today }
  }
  if (preset === "last_7") {
    return { fromDate: addDaysIso(today, -6), toDate: today }
  }
  if (preset === "last_30") {
    return { fromDate: addDaysIso(today, -29), toDate: today }
  }
  if (preset === "this_month") {
    const fromDate = `${today.slice(0, 7)}-01`
    return { fromDate, toDate: today }
  }
  if (preset === "academic_year" && year) {
    const toDate = today < year.endDate ? today : year.endDate
    return { fromDate: year.startDate, toDate }
  }
  return null
}

function FilterField({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      {children}
    </div>
  )
}

function KpiCard({
  title,
  value,
  hint,
  loading,
}: {
  title: string
  value: string
  hint?: string
  loading?: boolean
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{title}</CardDescription>
        <CardTitle className="text-2xl tabular-nums">
          {loading ? <Skeleton className="h-8 w-16" /> : value}
        </CardTitle>
      </CardHeader>
      {hint ? (
        <CardContent className="text-muted-foreground text-xs pt-0">{hint}</CardContent>
      ) : null}
    </Card>
  )
}

const ENROLLMENT_STATUS_LABELS: Record<string, string> = {
  active: "Active",
  transferred: "Transferred",
  withdrawn: "Withdrawn",
  completed: "Completed",
  archived: "Archived",
}

export function SchoolAnalyticsPage() {
  const scope = useAcademicScope()
  const { authorization } = useAuthorization()
  const canAnalytics =
    authorization?.isSuperAdmin || authorization?.pages["reports.analytics"]?.read
  const canCatalogue =
    authorization?.isSuperAdmin || authorization?.pages["reports.catalogue"]?.read
  const canView = canAnalytics || canCatalogue

  const [datePreset, setDatePreset] = useState<DatePreset>("academic_year")
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [gradeId, setGradeId] = useState("")
  const [sectionId, setSectionId] = useState("")

  const [activeTab, setActiveTab] = useState<AnalyticsTab>("overview")
  const [overview, setOverview] = useState<AnalyticsOverviewResponse | null>(null)
  const [students, setStudents] = useState<AnalyticsStudentsResponse | null>(null)
  const [attendance, setAttendance] = useState<AnalyticsAttendanceResponse | null>(null)
  const [teachers, setTeachers] = useState<AnalyticsTeachersResponse | null>(null)
  const [admissions, setAdmissions] = useState<AnalyticsAdmissionsResponse | null>(null)
  const [examinations, setExaminations] = useState<AnalyticsExaminationsResponse | null>(null)
  const [loadingTab, setLoadingTab] = useState<AnalyticsTab | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fetchGeneration = useRef(0)
  const loadedForFilter = useRef<{ key: string; tab: AnalyticsTab } | null>(null)

  const activeYear = useMemo(() => {
    const year = scope.years.find((entry) => entry.id === scope.academicYearId) as
      | (typeof scope.years)[number] & { startDate?: string; endDate?: string }
      | undefined
    if (!year?.startDate || !year?.endDate) {
      return undefined
    }
    return { startDate: year.startDate, endDate: year.endDate }
  }, [scope.years, scope.academicYearId])

  useEffect(() => {
    if (datePreset === "custom") {
      return
    }
    const bounds = presetBounds(datePreset, activeYear)
    if (bounds) {
      setFromDate(bounds.fromDate)
      setToDate(bounds.toDate)
    }
  }, [datePreset, activeYear])

  const filterQuery: AnalyticsQuery | null = useMemo(() => {
    if (!scope.academicYearId) {
      return null
    }
    return {
      academicYearId: scope.academicYearId,
      gradeId: gradeId || undefined,
      sectionId: sectionId || undefined,
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
    }
  }, [scope.academicYearId, gradeId, sectionId, fromDate, toDate])

  const filterKey = useMemo(() => (filterQuery ? JSON.stringify(filterQuery) : ""), [filterQuery])

  const filteredSections = useMemo(
    () =>
      scope.sections.filter(
        (section) =>
          section.status === "active" &&
          section.academicYearId === scope.academicYearId &&
          (!gradeId || section.gradeId === gradeId),
      ),
    [scope.sections, scope.academicYearId, gradeId],
  )

  const clearTabData = useCallback((tab: AnalyticsTab) => {
    switch (tab) {
      case "overview":
        setOverview(null)
        break
      case "students":
        setStudents(null)
        break
      case "attendance":
        setAttendance(null)
        break
      case "teachers":
        setTeachers(null)
        break
      case "admissions":
        setAdmissions(null)
        break
      case "examinations":
        setExaminations(null)
        break
      default:
        break
    }
  }, [])

  const loadTab = useCallback(
    async (tab: AnalyticsTab, force = false) => {
      if (!filterQuery || !filterKey) {
        setOverview(null)
        setStudents(null)
        setAttendance(null)
        setTeachers(null)
        setAdmissions(null)
        setExaminations(null)
        loadedForFilter.current = null
        return
      }

      if (
        !force &&
        loadedForFilter.current?.key === filterKey &&
        loadedForFilter.current.tab === tab
      ) {
        return
      }

      const generation = fetchGeneration.current + 1
      fetchGeneration.current = generation

      setLoadingTab(tab)
      setError(null)
      if (force) {
        clearTabData(tab)
      }

      try {
        if (tab === "overview") {
          setOverview(await getAnalyticsOverview(filterQuery))
        } else if (tab === "students") {
          setStudents(await getAnalyticsStudents(filterQuery))
        } else if (tab === "attendance") {
          setAttendance(await getAnalyticsAttendance(filterQuery))
        } else if (tab === "teachers") {
          setTeachers(await getAnalyticsTeachers(filterQuery))
        } else if (tab === "admissions") {
          setAdmissions(await getAnalyticsAdmissions(filterQuery))
        } else {
          setExaminations(await getAnalyticsExaminations(filterQuery))
        }
        if (generation === fetchGeneration.current) {
          loadedForFilter.current = { key: filterKey, tab }
        }
      } catch (caught) {
        if (generation !== fetchGeneration.current) {
          return
        }
        setError("This section could not be loaded.")
        notifyApiFailure(caught, "School analytics could not be loaded.")
      } finally {
        if (generation === fetchGeneration.current) {
          setLoadingTab(null)
        }
      }
    },
    [clearTabData, filterKey, filterQuery],
  )

  useEffect(() => {
    loadedForFilter.current = null
    setOverview(null)
    setStudents(null)
    setAttendance(null)
    setTeachers(null)
    setAdmissions(null)
    setExaminations(null)
    setError(null)
  }, [filterKey])

  useEffect(() => {
    if (filterQuery) {
      void loadTab(activeTab, false)
    }
  }, [activeTab, filterQuery, loadTab])

  const lastUpdated = useMemo(() => {
    switch (activeTab) {
      case "overview":
        return overview?.generatedAt
      case "students":
        return students?.generatedAt
      case "attendance":
        return attendance?.generatedAt
      case "teachers":
        return teachers?.generatedAt
      case "admissions":
        return admissions?.generatedAt
      case "examinations":
        return examinations?.generatedAt
      default:
        return undefined
    }
  }, [activeTab, overview, students, attendance, teachers, admissions, examinations])

  const tabLoading = loadingTab === activeTab

  if (!canView) {
    return (
      <p className="text-muted-foreground text-sm">You do not have permission to view school analytics.</p>
    )
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Filters</CardTitle>
          <CardDescription>Applied to the active category tab. Charts load when you open a tab.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid flex-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
          <FilterField label="Academic year" id="analytics-year">
            <select
              id="analytics-year"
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
          <FilterField label="Date range" id="analytics-preset">
            <select
              id="analytics-preset"
              className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
              value={datePreset}
              onChange={(e) => setDatePreset(e.target.value as DatePreset)}
            >
              <option value="today">Today</option>
              <option value="last_7">Last 7 days</option>
              <option value="last_30">Last 30 days</option>
              <option value="this_month">This month</option>
              <option value="academic_year">This academic year</option>
              <option value="custom">Custom range</option>
            </select>
          </FilterField>
          <FilterField label="From" id="analytics-from">
            <input
              id="analytics-from"
              type="date"
              className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
              value={fromDate}
              disabled={datePreset !== "custom"}
              onChange={(e) => {
                setDatePreset("custom")
                setFromDate(e.target.value)
              }}
            />
          </FilterField>
          <FilterField label="To" id="analytics-to">
            <input
              id="analytics-to"
              type="date"
              className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
              value={toDate}
              disabled={datePreset !== "custom"}
              onChange={(e) => {
                setDatePreset("custom")
                setToDate(e.target.value)
              }}
            />
          </FilterField>
          <FilterField label="Class / grade" id="analytics-grade">
            <select
              id="analytics-grade"
              className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
              value={gradeId}
              onChange={(e) => {
                setGradeId(e.target.value)
                setSectionId("")
              }}
            >
              <option value="">All classes</option>
              {scope.grades.map((grade) => (
                <option key={grade.id} value={grade.id}>
                  {grade.name}
                </option>
              ))}
            </select>
          </FilterField>
          <FilterField label="Section" id="analytics-section">
            <select
              id="analytics-section"
              className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
              disabled={!gradeId}
            >
              <option value="">All sections</option>
              {filteredSections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.name}
                </option>
              ))}
            </select>
          </FilterField>
        </div>
        <div className="flex shrink-0 flex-col items-start gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={tabLoading || !filterQuery}
            onClick={() => {
              loadedForFilter.current = null
              void loadTab(activeTab, true)
            }}
          >
            <IconRefresh className="size-4" />
            Refresh tab
          </Button>
          {lastUpdated ? (
            <p className="text-muted-foreground text-xs">
              Last updated {formatDisplayDateTime(lastUpdated)}
            </p>
          ) : null}
        </div>
        </CardContent>
      </Card>

      {!scope.academicYearId ? (
        <p className="text-muted-foreground text-sm">Choose an academic year to load analytics.</p>
      ) : (
        <Tabs
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as AnalyticsTab)}
          className="min-w-0 gap-4"
        >
            <TabsList variant="line" className="h-auto w-full flex-wrap justify-start">
            <TabsTrigger value="overview" className="cursor-pointer">Overview</TabsTrigger>
            <TabsTrigger value="students" className="cursor-pointer">Students</TabsTrigger>
            <TabsTrigger value="attendance" className="cursor-pointer">Attendance</TabsTrigger>
            <TabsTrigger value="teachers" className="cursor-pointer">Teachers</TabsTrigger>
            <TabsTrigger value="admissions" className="cursor-pointer">Admissions</TabsTrigger>
            <TabsTrigger value="examinations" className="cursor-pointer">Examinations</TabsTrigger>
          </TabsList>

          {error ? <p className="text-destructive text-sm">{error}</p> : null}

          <TabsContent value="overview" className="mt-0 space-y-4">
            {!tabLoading && !overview ? (
              <AnalyticsTabEmpty
                title="Overview could not be loaded"
                description="Try refreshing or adjust your filters."
              />
            ) : (
              <OverviewKpis loading={tabLoading} overview={overview} />
            )}
          </TabsContent>

          <TabsContent value="students" className="mt-0 space-y-4">
            <SectionHeading title="Student overview" href="/student-management/directory" />
            <div className="grid gap-4 xl:grid-cols-2">
              <ChartCard title="Enrollment trend" description="New enrollments by month (enrolled_on).">
                {students?.enrollmentTrend.some((row) => row.newEnrollments > 0) ? (
                  <AnalyticsLineChart
                    data={students.enrollmentTrend}
                    xKey="label"
                    yKey="newEnrollments"
                    xAxisLabel="Month"
                    yAxisLabel="New enrollments"
                  />
                ) : (
                  <AnalyticsChartEmpty
                    loading={tabLoading && !students}
                    title="No enrollment activity"
                    description="New admissions in the selected period will appear on this chart."
                    illustrationSrc="/illustrations/student_directory_empty.png"
                  />
                )}
              </ChartCard>
              <ChartCard title="Students by grade" description="Active enrollments per grade.">
                {students?.studentsByGrade.some((row) => row.count > 0) ? (
                  <AnalyticsBarChart
                    data={students.studentsByGrade}
                    categoryKey="gradeName"
                    valueKey="count"
                    valueLabel="Students"
                    xAxisLabel="Grade / class"
                    yAxisLabel="Students"
                  />
                ) : (
                  <AnalyticsChartEmpty
                    loading={tabLoading && !students}
                    title="No students by grade"
                    description="Active enrollments for the academic year will appear here."
                    illustrationSrc="/illustrations/student_directory_empty.png"
                  />
                )}
              </ChartCard>
            </div>
            <div className="grid gap-4 xl:grid-cols-2">
              {gradeId && students?.studentsBySection.some((row) => row.count > 0) ? (
                <ChartCard title="Students by section" description="Sections in the selected class.">
                  <AnalyticsBarChart
                    data={students.studentsBySection}
                    categoryKey="sectionName"
                    valueKey="count"
                    valueLabel="Students"
                    xAxisLabel="Section"
                    yAxisLabel="Students"
                  />
                </ChartCard>
              ) : null}
              <ChartCard title="Enrollment status" description="Counts by enrollment status for the academic year.">
                {students?.enrollmentStatusDistribution.some((row) => row.count > 0) ? (
                  <AnalyticsDonutChart
                    config={{
                      ...analyticsChartConfig,
                      ...Object.fromEntries(
                        students.enrollmentStatusDistribution.map((row, index) => [
                          row.status,
                          {
                            label: ENROLLMENT_STATUS_LABELS[row.status] ?? row.status,
                            color: `var(--chart-${(index % 5) + 1})`,
                          },
                        ]),
                      ),
                    }}
                    data={students.enrollmentStatusDistribution.map((row) => ({
                      key: row.status,
                      label: ENROLLMENT_STATUS_LABELS[row.status] ?? row.status,
                      value: row.count,
                    }))}
                    centerLabel="Students"
                  />
                ) : (
                  <AnalyticsChartEmpty
                    loading={tabLoading && !students}
                    title="No enrollment status data"
                    description="Enrollment records for this academic year will appear here."
                    illustrationSrc="/illustrations/student_directory_empty.png"
                  />
                )}
              </ChartCard>
            </div>
          </TabsContent>

          <TabsContent value="attendance" className="mt-0 space-y-4">
            <SectionHeading title="Attendance overview" href="/attendance-management/students" />
            <div className="grid gap-4 xl:grid-cols-2">
              <ChartCard
                title="Daily attendance trend"
                description="Submitted registers on working days only; % = (present + late + half day) / marked."
              >
                {attendance?.dailyTrend.some((row) => row.marked > 0) ? (
                  <AnalyticsLineChart
                    data={attendance.dailyTrend.filter((row) => row.percentage != null)}
                    xKey="date"
                    yKey="percentage"
                    yDomain={[0, 100]}
                    allowDecimals
                    xAxisLabel="Date"
                    yAxisLabel="Attendance %"
                    xTickFormatter={(value) => formatDisplayDate(value)}
                    tooltipLabelFormatter={(value) => formatDisplayDate(value)}
                  />
                ) : (
                  <AnalyticsChartEmpty
                    loading={tabLoading && !attendance}
                    title="No attendance trend data"
                    description="Submit student attendance registers for working days in the selected range."
                    illustrationSrc="/illustrations/classes_empty.png"
                  />
                )}
              </ChartCard>
              <ChartCard title="Attendance distribution" description="Marked records in submitted sessions.">
                {attendance?.distribution.length ? (
                  <AnalyticsHorizontalBarChart
                    data={attendance.distribution}
                    labelKey="label"
                    valueKey="count"
                    xAxisLabel="Number of records"
                  />
                ) : (
                  <AnalyticsChartEmpty
                    loading={tabLoading && !attendance}
                    title="No attendance breakdown"
                    description="Marked attendance records will show present, absent, and other statuses."
                    illustrationSrc="/illustrations/classes_empty.png"
                  />
                )}
              </ChartCard>
            </div>
            {!gradeId ? (
              <ChartCard title="Grade-wise attendance" description="Compare attendance across grades.">
                {attendance?.gradeWise.some((row) => row.marked > 0) ? (
                  <AnalyticsBarChart
                    data={attendance.gradeWise.filter((row) => row.percentage != null)}
                    categoryKey="gradeName"
                    valueKey="percentage"
                    yDomain={[0, 100]}
                    valueLabel="Attendance %"
                    allowDecimals
                    xAxisLabel="Grade / class"
                    yAxisLabel="Attendance %"
                  />
                ) : (
                  <AnalyticsChartEmpty
                    loading={tabLoading && !attendance}
                    title="No grade-wise attendance"
                    description="Grade comparisons appear after attendance is submitted across sections."
                    illustrationSrc="/illustrations/classes_empty.png"
                  />
                )}
              </ChartCard>
            ) : null}
            {attendance?.summary ? (
              <p className="text-muted-foreground text-sm">
                Average attendance {attendance.summary.averageAttendancePercentage ?? "—"}%
                {attendance.summary.highestGrade
                  ? ` · Highest: ${attendance.summary.highestGrade.gradeName} (${attendance.summary.highestGrade.percentage}%)`
                  : ""}
                {attendance.summary.lowestGrade
                  ? ` · Lowest: ${attendance.summary.lowestGrade.gradeName} (${attendance.summary.lowestGrade.percentage}%)`
                  : ""}
              </p>
            ) : null}
          </TabsContent>

          <TabsContent value="teachers" className="mt-0 space-y-4">
            <SectionHeading title="Teacher overview" href="/teacher-management/directory" />
            <div className="grid gap-4 xl:grid-cols-2">
              <ChartCard title="Teachers by department" description="Active staff grouped by department.">
                {teachers?.byDepartment.some((row) => row.count > 0) ? (
                  <AnalyticsBarChart
                    data={teachers.byDepartment}
                    categoryKey="departmentName"
                    valueKey="count"
                    valueLabel="Teachers"
                    xAxisLabel="Department"
                    yAxisLabel="Teachers"
                  />
                ) : (
                  <AnalyticsChartEmpty
                    loading={tabLoading && !teachers}
                    title="No teachers by department"
                    description="Assign departments to staff to see this breakdown."
                    illustrationSrc="/illustrations/student_directory_empty.png"
                  />
                )}
              </ChartCard>
              <ChartCard title="New teachers" description="Staff joining dates in the selected period.">
                {teachers?.joiningTrend.some((row) => row.newTeachers > 0) ? (
                  <AnalyticsLineChart
                    data={teachers.joiningTrend}
                    xKey="month"
                    yKey="newTeachers"
                    xAxisLabel="Month"
                    yAxisLabel="New teachers"
                  />
                ) : (
                  <AnalyticsChartEmpty
                    loading={tabLoading && !teachers}
                    title="No new teachers in this period"
                    description="Staff joining dates within the filter range will appear here."
                    illustrationSrc="/illustrations/student_directory_empty.png"
                  />
                )}
              </ChartCard>
            </div>
            {teachers?.teacherAttendanceAccessible ? (
              <div className="grid gap-4 xl:grid-cols-2">
                <ChartCard
                  title="Teacher attendance trend"
                  description="Submitted school-wide teacher registers on working days."
                >
                  {teachers.teacherAttendance?.dailyTrend.some((row) => row.marked > 0) ? (
                    <AnalyticsLineChart
                      data={teachers.teacherAttendance.dailyTrend.filter((row) => row.percentage != null)}
                      xKey="date"
                      yKey="percentage"
                      yDomain={[0, 100]}
                      allowDecimals
                      xAxisLabel="Date"
                      yAxisLabel="Attendance %"
                      xTickFormatter={(value) => formatDisplayDate(value)}
                      tooltipLabelFormatter={(value) => formatDisplayDate(value)}
                    />
                  ) : (
                    <AnalyticsChartEmpty
                      loading={tabLoading && !teachers}
                      title="No teacher attendance yet"
                      description="Mark and submit teacher attendance registers for the selected period."
                      illustrationSrc="/illustrations/classes_empty.png"
                    />
                  )}
                </ChartCard>
                <ChartCard title="Teacher attendance breakdown" description="Marked records in submitted registers.">
                  {teachers.teacherAttendance?.distribution.length ? (
                    <AnalyticsHorizontalBarChart
                      data={teachers.teacherAttendance.distribution}
                      labelKey="label"
                      valueKey="count"
                      xAxisLabel="Number of records"
                    />
                  ) : (
                    <AnalyticsChartEmpty
                      loading={tabLoading && !teachers}
                      title="No teacher attendance records"
                      description="Submitted teacher attendance will appear here."
                      illustrationSrc="/illustrations/classes_empty.png"
                    />
                  )}
                </ChartCard>
              </div>
            ) : teachers && !tabLoading ? (
              <AnalyticsTabEmpty
                title="Teacher attendance not available"
                description="You need permission to view teacher attendance registers."
                illustrationSrc="/illustrations/list_empty_dark.svg"
              />
            ) : null}
            {teachers?.teacherAttendance?.summary.totalMarkedRecords ? (
              <p className="text-muted-foreground text-sm">
                Teacher attendance average {teachers.teacherAttendance.summary.averageAttendancePercentage ?? "—"}%
                {" · "}
                {teachers.teacherAttendance.summary.totalMarkedRecords} marked records in period
              </p>
            ) : null}
            {teachers ? (
              <p className="text-muted-foreground text-sm">
                {teachers.teachersWithClassAssignments} teachers with active subject assignments this year.
              </p>
            ) : null}
          </TabsContent>

          <TabsContent value="admissions" className="mt-0 space-y-4">
            <SectionHeading title="Admissions overview" href="/admission-management/dashboard" />
            {admissions?.available === false ? (
              <AnalyticsTabEmpty
                title="Admissions analytics unavailable"
                description="You do not have permission to view admission application analytics."
                illustrationSrc="/illustrations/student_directory_empty.png"
              />
            ) : (
              <>
                <div className="grid gap-4 xl:grid-cols-2">
                  <ChartCard title="Application status" description="Current application status distribution.">
                    {admissions?.statusDistribution?.length ? (
                      <AnalyticsHorizontalBarChart
                        data={admissions.statusDistribution.map((row) => ({
                          label: row.status.replaceAll("_", " "),
                          count: row.count,
                        }))}
                        labelKey="label"
                        valueKey="count"
                        xAxisLabel="Applications"
                      />
                    ) : (
                      <AnalyticsChartEmpty
                        loading={tabLoading && !admissions}
                        title="No application status data"
                        description="Applications for the selected filters will appear here."
                        illustrationSrc="/illustrations/student_directory_empty.png"
                      />
                    )}
                  </ChartCard>
                  <ChartCard title="Applications over time" description="Applications submitted in each period.">
                    {admissions?.applicationTrends?.some((row) => row.count > 0) ? (
                      <AnalyticsLineChart
                        data={admissions.applicationTrends}
                        xKey="period"
                        yKey="count"
                        xAxisLabel="Period"
                        yAxisLabel="Applications"
                      />
                    ) : (
                      <AnalyticsChartEmpty
                        loading={tabLoading && !admissions}
                        title="No application trend data"
                        description="Submitted applications over time will appear on this chart."
                        illustrationSrc="/illustrations/student_directory_empty.png"
                      />
                    )}
                  </ChartCard>
                </div>
                {admissions?.enrollmentAnalytics ? (
                  <p className="text-muted-foreground text-sm">
                    Enrollment conversion (accepted → enrolled):{" "}
                    {admissions.enrollmentAnalytics.conversionRate}%
                  </p>
                ) : null}
              </>
            )}
          </TabsContent>

          <TabsContent value="examinations" className="mt-0 space-y-4">
            <SectionHeading title="Academic performance" href="/examination-assessment/examinations" />
            {examinations && examinations.studentsWithPublishedResults === 0 && !tabLoading ? (
              <AnalyticsTabEmpty
                title="No examination results yet"
                description="Publish report cards for examinations to see performance analytics here."
                illustrationSrc="/illustrations/classes_empty.png"
              />
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-3">
                  <KpiCard
                    title="Published report cards"
                    value={examinations ? String(examinations.publishedReportCards) : "—"}
                    loading={tabLoading && !examinations}
                  />
                  <KpiCard
                    title="Students with results"
                    value={examinations ? String(examinations.studentsWithPublishedResults) : "—"}
                    loading={tabLoading && !examinations}
                  />
                  <KpiCard
                    title="Overall pass %"
                    value={
                      examinations?.overallPassPercentage != null
                        ? `${examinations.overallPassPercentage}%`
                        : "—"
                    }
                    loading={tabLoading && !examinations}
                  />
                </div>
                <div className="grid gap-4 xl:grid-cols-2">
                  <ChartCard title="Grade-wise performance" description="From latest published result snapshots.">
                    {examinations?.gradeWisePerformance.length ? (
                      <AnalyticsBarChart
                        data={examinations.gradeWisePerformance.filter((row) => row.averagePercentage != null)}
                        categoryKey="gradeName"
                        valueKey="averagePercentage"
                        yDomain={[0, 100]}
                        valueLabel="Avg %"
                        allowDecimals
                        xAxisLabel="Grade / class"
                        yAxisLabel="Average %"
                      />
                    ) : (
                      <AnalyticsChartEmpty
                        loading={tabLoading && !examinations}
                        title="No grade performance data"
                        illustrationSrc="/illustrations/classes_empty.png"
                      />
                    )}
                  </ChartCard>
                  <ChartCard title="Subject-wise average" description="Across published examinations.">
                    {examinations?.subjectWiseAverage.some((row) => row.averagePercentage != null) ? (
                      <AnalyticsHorizontalBarChart
                        data={examinations.subjectWiseAverage.slice(0, 12).map((row) => ({
                          label: row.subjectName,
                          averagePercentage: row.averagePercentage ?? 0,
                        }))}
                        labelKey="label"
                        valueKey="averagePercentage"
                        allowDecimals
                        xAxisLabel="Average %"
                      />
                    ) : (
                      <AnalyticsChartEmpty
                        loading={tabLoading && !examinations}
                        title="No subject averages"
                        description="Published subject results will appear here."
                        illustrationSrc="/illustrations/classes_empty.png"
                      />
                    )}
                  </ChartCard>
                </div>
              </>
            )}
          </TabsContent>
        </Tabs>
      )}
    </div>
  )
}

function formatDisplayDateRange(from: string, to: string) {
  return `${formatDisplayDate(from)} – ${formatDisplayDate(to)}`
}

function OverviewKpis({
  loading,
  overview,
}: {
  loading: boolean
  overview: AnalyticsOverviewResponse | null
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <KpiCard
        title="Enrolled students"
        loading={loading && !overview}
        value={overview ? String(overview.kpis.enrolledStudents) : "—"}
        hint={overview ? formatDisplayDateRange(overview.fromDate, overview.toDate) : undefined}
      />
      <KpiCard
        title="New admissions (period)"
        loading={loading && !overview}
        value={overview ? String(overview.kpis.newlyAdmittedStudents) : "—"}
        hint={
          overview?.kpis.newlyAdmittedComparison?.changePercent != null
            ? `${overview.kpis.newlyAdmittedComparison.changePercent}% vs prior period`
            : undefined
        }
      />
      <KpiCard
        title="Active teachers"
        loading={loading && !overview}
        value={overview ? String(overview.kpis.activeTeachers) : "—"}
      />
      <KpiCard
        title="Today's attendance"
        loading={loading && !overview}
        value={
          overview?.kpis.todayAttendance?.percentage != null
            ? `${overview.kpis.todayAttendance.percentage}%`
            : overview?.kpis.todayAttendance?.marked === 0
              ? "No data"
              : "—"
        }
        hint={
          overview?.kpis.todayAttendance
            ? `${overview.kpis.todayAttendance.present} present · ${overview.kpis.todayAttendance.absent} absent`
            : undefined
        }
      />
      <KpiCard
        title="Active sections"
        loading={loading && !overview}
        value={overview ? String(overview.kpis.activeSections) : "—"}
      />
      <KpiCard
        title="Withdrawn / archived"
        loading={loading && !overview}
        value={overview ? String(overview.kpis.archivedOrWithdrawnStudents) : "—"}
      />
      <KpiCard
        title="New teachers (period)"
        loading={loading && !overview}
        value={overview ? String(overview.kpis.newTeachers) : "—"}
      />
      <KpiCard
        title="Upcoming examinations"
        loading={loading && !overview}
        value={
          overview?.kpis.upcomingExaminations != null
            ? String(overview.kpis.upcomingExaminations)
            : "—"
        }
      />
    </div>
  )
}

function SectionHeading({ title, href }: { title: string; href: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h3 className="text-sm font-medium">{title}</h3>
      <Link
        href={href}
        className="text-muted-foreground hover:text-foreground inline-flex h-8 items-center gap-1 text-xs"
      >
        View module
        <IconArrowRight className="size-3.5" />
      </Link>
    </div>
  )
}

function ChartCard({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

function AnalyticsChartEmpty({
  loading,
  title = "No data for the current filters",
  description,
  illustrationSrc = "/illustrations/list_empty_dark.svg",
}: {
  loading?: boolean
  title?: string
  description?: string
  illustrationSrc?: string
}) {
  if (loading) {
    return <Skeleton className="h-[280px] w-full" />
  }
  return (
    <ListEmptyState
      title={title}
      description={description}
      illustrationSrc={illustrationSrc}
      size="md"
      className="min-h-[240px] py-8"
    />
  )
}

function AnalyticsTabEmpty({
  title,
  description,
  illustrationSrc = "/illustrations/list_empty_dark.svg",
}: {
  title: string
  description?: string
  illustrationSrc?: string
}) {
  return (
    <Card>
      <CardContent className="pt-6">
        <ListEmptyState
          title={title}
          description={description}
          illustrationSrc={illustrationSrc}
          size="md"
          className="py-10"
        />
      </CardContent>
    </Card>
  )
}
