"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react"

import { AttendanceYearProgressRing } from "@/components/attendance/attendance-year-progress-ring"
import { AttendanceStatusBadge } from "@/components/attendance-status-badge"
import { PortalEmptyState } from "@/components/portal-empty-state"
import { usePortalSession } from "@/components/portal-session-provider"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import type { PortalAttendanceMonth } from "@/features/attendance/attendance-types"
import { portalApi } from "@/lib/api"
import { notifyApiFailure } from "@/lib/notify"
import { schoolToday } from "@/lib/timetable-dates"

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

function monthFromToday(): { year: number; month: number } {
  const today = schoolToday()
  return { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) }
}

function shiftMonth(year: number, month: number, delta: number) {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1))
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 }
}

function SummaryChip({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border px-3 py-2 text-center">
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className="text-lg font-semibold tabular-nums">{value}</p>
    </div>
  )
}

export function PortalStudentAttendanceView({
  title,
  description,
  role,
}: {
  title: string
  description: string
  role: "parent" | "student"
}) {
  const { user, ready } = usePortalSession()
  const [cursor, setCursor] = useState(monthFromToday)
  const [data, setData] = useState<PortalAttendanceMonth | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const result = await portalApi<PortalAttendanceMonth>(
        `/attendance/month?year=${cursor.year}&month=${cursor.month}`,
      )
      setData(result)
    } catch (caught) {
      notifyApiFailure(caught, "Attendance could not be loaded")
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [cursor.month, cursor.year])

  useEffect(() => {
    if (!ready || !user) {
      return
    }
    void load()
  }, [load, ready, user, user?.selectedStudent?.studentId])

  const calendarCells = useMemo(() => {
    if (!data) {
      return []
    }
    const firstDow = new Date(Date.UTC(data.month.year, data.month.month - 1, 1)).getUTCDay()
    const statusByDate = new Map(data.days.map((day) => [day.date, day]))
    const blanks = Array.from({ length: firstDow }, () => null as string | null)
    const dates = data.days.map((day) => day.date)
    return [...blanks, ...dates].map((date) => (date ? (statusByDate.get(date) ?? null) : null))
  }, [data])

  const subtitle = role === "parent" && data?.contextLabel ? data.contextLabel : description

  if (!ready) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-muted-foreground mt-1 text-sm">{subtitle}</p>
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base">
              {MONTHS[cursor.month - 1]} {cursor.year}
            </CardTitle>
            <CardDescription>
              {data?.student.displayName}
              {data?.student.rollNumber ? ` · Roll ${data.student.rollNumber}` : ""}
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setCursor((current) => shiftMonth(current.year, current.month, -1))}
            >
              <IconChevronLeft className="size-4" />
            </Button>
            <Button type="button" variant="outline" onClick={() => setCursor(monthFromToday())}>
              This month
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setCursor((current) => shiftMonth(current.year, current.month, 1))}
            >
              <IconChevronRight className="size-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? (
            <Skeleton className="h-40 w-full" />
          ) : !data ? (
            <PortalEmptyState title="No attendance data" description="Try another month or check back later." />
          ) : (
            <>
              <div className="flex flex-col items-center gap-3 rounded-xl border bg-muted/20 px-4 py-6">
                <p className="text-muted-foreground text-center text-xs font-medium uppercase tracking-wide">
                  Academic year · {data.yearSummary.academicYearName || data.academicYear.name}
                </p>
                <AttendanceYearProgressRing percent={data.yearSummary.percent} />
                <div className="text-center text-sm">
                 
                  <p className="mt-1">
                    <span className="text-muted-foreground">Total present: </span>
                    <span className="font-semibold tabular-nums">{data.yearSummary.present}</span>
                  </p>
                  <p className="mt-1">
                    <span className="text-muted-foreground">Total absent: </span>
                    <span className="font-semibold tabular-nums">{data.yearSummary.absent}</span>
                  </p>
                  <p className="mt-1">
                    <span className="text-muted-foreground">Total classes: </span>
                    <span className="font-semibold tabular-nums">{data.yearSummary.totalClasses}</span>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
                <SummaryChip label="Present" value={data.summary.present + data.summary.half_day} />
                <SummaryChip label="Absent" value={data.summary.absent} />
                <SummaryChip label="Late" value={data.summary.late} />
                <SummaryChip label="Leave" value={data.summary.leave} />
                <SummaryChip label="Excused" value={data.summary.excused} />
                {/* <SummaryChip label="Unmarked" value={data.summary.unmarked} /> */}
                <SummaryChip label="Holidays" value={data.summary.holiday} />
                <SummaryChip label="Week-offs" value={data.summary.nonWorking} />
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted-foreground">
                {WEEKDAYS.map((day) => (
                  <div key={day} className="py-1">
                    {day}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {calendarCells.map((day, index) => {
                  if (!day) {
                    return <div key={`blank-${index}`} className="min-h-16 rounded-lg border border-transparent" />
                  }
                  const dayNum = Number(day.date.slice(8, 10))
                  return (
                    <div
                      key={day.date}
                      className="min-h-16 rounded-lg border p-1.5 text-left text-xs"
                      title={day.holidayTitle ?? undefined}
                    >
                      <div className="font-medium tabular-nums">{dayNum}</div>
                      {day.isHoliday ? (
                        <span className="text-rose-600 dark:text-rose-400">Holiday</span>
                      ) : !day.isWorkingDay ? (
                        <span className="text-muted-foreground">Off</span>
                      ) : day.status ? (
                        <AttendanceStatusBadge value={day.status} className="mt-1 max-w-full truncate text-[10px]" />
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </div>
                  )
                })}
              </div>

              {/* Daily log — hidden in favor of academic-year attendance ring; kept for reference.
              <div className="space-y-2">
                <h3 className="text-sm font-medium">Daily log</h3>
                <ul className="divide-y rounded-lg border text-sm">
                  {data.days
                    .filter((day) => day.isWorkingDay && !day.isHoliday)
                    .slice()
                    .reverse()
                    .map((day) => (
                      <li key={day.date} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                        <span>{formatDisplayDate(day.date)}</span>
                        {day.status ? (
                          <AttendanceStatusBadge value={day.status} />
                        ) : (
                          <span className="text-muted-foreground">Not marked</span>
                        )}
                      </li>
                    ))}
                </ul>
              </div>
              */}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}