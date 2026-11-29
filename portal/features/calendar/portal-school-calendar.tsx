"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import {
  IconChevronLeft,
  IconChevronRight,
  IconChevronsLeft,
  IconChevronsRight,
} from "@tabler/icons-react"

import { PortalEmptyState } from "@/components/portal-empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import type { PortalCalendarEntry } from "@/features/portal-types"
import { portalApi } from "@/lib/api"
import { formatDisplayDate, formatDisplayDateLong } from "@/lib/format-display-date"
import { formatTime12h } from "@/lib/time"
import { notifyApiFailure } from "@/lib/notify"

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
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

const HOLIDAY_CHIP =
  "border border-rose-200 bg-rose-50 text-rose-950 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-100"
const EVENT_CHIP =
  "border border-sky-200 bg-sky-50 text-sky-950 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-100"

function entriesForDay(entries: PortalCalendarEntry[], iso: string) {
  return entries.filter((entry) => entry.startDate <= iso && entry.endDate >= iso)
}

function todayIso(reference = new Date()) {
  return `${reference.getFullYear()}-${String(reference.getMonth() + 1).padStart(2, "0")}-${String(reference.getDate()).padStart(2, "0")}`
}

function CalendarLegend() {
  return (
    <div className="flex flex-wrap gap-4 text-sm">
      <span className="flex items-center gap-2">
        <span className="size-3 rounded-sm border border-rose-200 bg-rose-50" />
        Holiday
      </span>
      <span className="flex items-center gap-2">
        <span className="size-3 rounded-sm border border-sky-200 bg-sky-50" />
        Special event
      </span>
    </div>
  )
}

function CalendarEntryDetail({ selected }: { selected: PortalCalendarEntry }) {
  return (
    <div className="flex flex-col gap-3 text-sm">
      <p>{formatDisplayDateLong(selected.startDate)}</p>
      {selected.endDate !== selected.startDate ? (
        <p className="text-muted-foreground">Until {formatDisplayDate(selected.endDate)}</p>
      ) : null}
      {selected.description ? <p className="text-muted-foreground">{selected.description}</p> : null}
      {!selected.allDay && selected.startTime && selected.endTime ? (
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-lg border px-3 py-2">
            <p className="text-muted-foreground text-xs">Start time</p>
            <p className="font-medium">{formatTime12h(selected.startTime)}</p>
          </div>
          <div className="rounded-lg border px-3 py-2">
            <p className="text-muted-foreground text-xs">End time</p>
            <p className="font-medium">{formatTime12h(selected.endTime)}</p>
          </div>
        </div>
      ) : selected.allDay ? (
        <p className="text-muted-foreground">All day</p>
      ) : null}
    </div>
  )
}

export function PortalSchoolCalendar({ title }: { title: string }) {
  const today = new Date()
  const [year, setYear] = useState(today.getFullYear())
  const [month, setMonth] = useState(today.getMonth() + 1)
  const [entries, setEntries] = useState<PortalCalendarEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<PortalCalendarEntry | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await portalApi<{ entries: PortalCalendarEntry[] }>(`/calendar/month?year=${year}&month=${month}`)
      setEntries(data.entries)
    } catch (caught) {
      notifyApiFailure(caught, "Calendar could not be loaded")
    } finally {
      setLoading(false)
    }
  }, [month, year])

  useEffect(() => {
    void load()
  }, [load])

  const grid = useMemo(() => {
    const firstDow = new Date(year, month - 1, 1).getDay()
    const daysInMonth = new Date(year, month, 0).getDate()
    const cells: Array<{ iso: string | null; day: number | null }> = []
    for (let i = 0; i < firstDow; i++) {
      cells.push({ iso: null, day: null })
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
      cells.push({ iso, day })
    }
    return cells
  }, [month, year])

  const todayIsoValue = todayIso()

  function shiftMonth(delta: number) {
    let nextMonth = month + delta
    let nextYear = year
    if (nextMonth < 1) {
      nextMonth = 12
      nextYear -= 1
    } else if (nextMonth > 12) {
      nextMonth = 1
      nextYear += 1
    }
    setMonth(nextMonth)
    setYear(nextYear)
  }

  function goToday() {
    setYear(today.getFullYear())
    setMonth(today.getMonth() + 1)
  }

  return (
    <div className="flex max-w-6xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-muted-foreground mt-1 text-sm">Holidays and events published by your school.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Academic calendar</CardTitle>
          <CardDescription>
            Institution-wide holidays and special events for students, parents, and teachers. Click an entry to view
            details.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <CalendarLegend />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <Button type="button" size="icon-sm" variant="outline" aria-label="Previous year" onClick={() => setYear((y) => y - 1)}>
                <IconChevronsLeft className="size-4" />
              </Button>
              <Button type="button" size="icon-sm" variant="outline" aria-label="Previous month" onClick={() => shiftMonth(-1)}>
                <IconChevronLeft className="size-4" />
              </Button>
              <span className="min-w-40 text-center font-medium">
                {MONTHS[month - 1]} {year}
              </span>
              <Button type="button" size="icon-sm" variant="outline" aria-label="Next month" onClick={() => shiftMonth(1)}>
                <IconChevronRight className="size-4" />
              </Button>
              <Button type="button" size="icon-sm" variant="outline" aria-label="Next year" onClick={() => setYear((y) => y + 1)}>
                <IconChevronsRight className="size-4" />
              </Button>
            </div>
          </div>
          <Button type="button" size="sm" variant="outline" className="w-fit" onClick={goToday}>
            Today
          </Button>
        </CardContent>
      </Card>

      {loading ? (
        <Skeleton className="h-96 w-full rounded-xl" />
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <div className="grid min-w-[720px] grid-cols-7 border-b bg-muted/40 text-center text-xs font-medium">
            {WEEKDAYS.map((day) => (
              <div key={day} className="px-2 py-2">
                {day}
              </div>
            ))}
          </div>
          <div className="grid min-w-[720px] grid-cols-7">
            {grid.map((cell, index) => {
              if (!cell.iso || !cell.day) {
                return <div key={`pad-${index}`} className="min-h-28 border-b border-r bg-muted/20" />
              }
              const dayEntries = entriesForDay(entries, cell.iso)
              const isToday = cell.iso === todayIsoValue
              return (
                <div
                  key={cell.iso}
                  className={`min-h-28 border-b border-r p-1 text-left ${isToday ? "bg-amber-50/80" : "bg-background"}`}
                >
                  <div className="text-muted-foreground mb-1 text-xs font-medium">{cell.day}</div>
                  <div className="flex flex-col gap-1">
                    {dayEntries.slice(0, 3).map((entry) => (
                      <button
                        key={`${entry.id}-${cell.iso}`}
                        type="button"
                        className={`w-full rounded px-1 py-0.5 text-left text-[10px] leading-tight ${
                          entry.kind === "holiday" ? HOLIDAY_CHIP : EVENT_CHIP
                        }`}
                        onClick={() => setSelected(entry)}
                      >
                        {entry.title}
                      </button>
                    ))}
                    {dayEntries.length > 3 ? (
                      <span className="text-muted-foreground text-[10px]">+{dayEntries.length - 3} more</span>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {!loading && entries.length === 0 ? (
        <PortalEmptyState
          title="No calendar entries"
          description="Your school has not published holidays or events for this month."
        />
      ) : null}

      <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        {selected ? (
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className={selected.kind === "holiday" ? "text-rose-700 dark:text-rose-300" : "text-sky-800 dark:text-sky-300"}>
                {selected.title}
              </DialogTitle>
              <DialogDescription className="flex flex-wrap items-center gap-2 pt-1">
                <StatusBadge value={selected.kind} />
                {selected.scope ? (
                  <span className="text-xs uppercase tracking-wide text-muted-foreground">{selected.scope}</span>
                ) : null}
              </DialogDescription>
            </DialogHeader>
            <CalendarEntryDetail selected={selected} />
            <DialogFooter>
              <Button type="button" onClick={() => setSelected(null)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        ) : null}
      </Dialog>
    </div>
  )
}