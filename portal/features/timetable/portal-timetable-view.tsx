"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react"

import { PortalEmptyState } from "@/components/portal-empty-state"
import { usePortalSession } from "@/components/portal-session-provider"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import type { PortalTimetableWeek } from "@/features/portal-types"
import { PortalTimetableGrid, PortalTimetableMobile } from "@/features/timetable/portal-timetable-grid"
import { portalApi } from "@/lib/api"
import { formatWeekRangeLong } from "@/lib/format-display-date"
import { notifyApiFailure } from "@/lib/notify"
import { addDays, schoolToday, startOfWeek } from "@/lib/timetable-dates"

export function PortalTimetableView({
  title,
  description,
  role,
}: {
  title: string
  description: string
  role: "teacher" | "student" | "parent"
}) {
  const { user, ready } = usePortalSession()
  const [weekStart, setWeekStart] = useState(() => startOfWeek(schoolToday()))
  const [selectedDate, setSelectedDate] = useState(() => schoolToday())
  const [data, setData] = useState<PortalTimetableWeek | null>(null)
  const [loading, setLoading] = useState(true)

  const weekEnd = useMemo(() => addDays(weekStart, 6), [weekStart])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const result = await portalApi<PortalTimetableWeek>(`/timetable/week?from=${weekStart}`)
      setData(result)
      if (!result.days.some((day) => day.date === selectedDate) && result.days[0]) {
        setSelectedDate(result.days[0].date)
      }
    } catch (caught) {
      notifyApiFailure(caught, "Timetable could not be loaded")
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [weekStart])

  useEffect(() => {
    if (!ready || !user) {
      return
    }
    void load()
  }, [load, ready, user, user?.selectedStudent?.studentId])

  function shiftWeek(deltaDays: number) {
    setWeekStart((current) => addDays(current, deltaDays))
    setSelectedDate((current) => addDays(current, deltaDays))
  }

  function goToday() {
    const today = schoolToday()
    setWeekStart(startOfWeek(today))
    setSelectedDate(today)
  }

  if (!ready) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  const subtitle =
    role === "parent" && data?.contextLabel ? data.contextLabel : description

  const periods = data?.periods ?? []
  const days = data?.days ?? []
  const yearLabel = data?.academicYear?.name

  return (
    <div className="flex w-full min-w-0 max-w-full flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-muted-foreground mt-1 text-sm">{subtitle}</p>
      </div>

      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground shrink-0 text-sm">
          {yearLabel ? `Academic year ${yearLabel}` : "Your weekly timetable"}
        </p>
        <div className="flex min-w-0 max-w-full flex-wrap items-center justify-end gap-2">
          <Button variant="outline" size="icon" aria-label="Previous week" onClick={() => shiftWeek(-7)}>
            <IconChevronLeft className="size-4" />
          </Button>
          <p className="min-w-0 max-w-full px-1 text-center text-sm font-semibold leading-snug sm:text-base">
            {formatWeekRangeLong(weekStart, weekEnd)}
          </p>
          <Button variant="outline" size="icon" aria-label="Next week" onClick={() => shiftWeek(7)}>
            <IconChevronRight className="size-4" />
          </Button>
          <Button variant="outline" onClick={goToday}>
            Today
          </Button>
        </div>
      </div>

      {loading ? (
        <Skeleton className="min-h-[28rem] w-full rounded-lg" />
      ) : !data || days.length === 0 ? (
        <PortalEmptyState
          title="No timetable yet"
          description="Your school may still be publishing the bell schedule or class assignments for this week."
        />
      ) : (
        <>
          <PortalTimetableGrid periods={periods} days={days} role={role} />
          <PortalTimetableMobile
            days={days}
            periods={periods}
            role={role}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
          />
        </>
      )}
    </div>
  )
}