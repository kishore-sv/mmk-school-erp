"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "cn"
import { formatDisplayDate } from "@/lib/format-display-date"
import type { PortalPeriodOption, PortalTimetableCard, PortalTimetableDay } from "@/features/portal-types"
import { PortalTimetableCardView } from "./portal-timetable-card"

export function PortalTimetableGrid({
  periods,
  days,
  role,
}: {
  periods: PortalPeriodOption[]
  days: PortalTimetableDay[]
  role: "teacher" | "student" | "parent"
}) {
  const sortedPeriods = [...periods].sort((a, b) => a.sortOrder - b.sortOrder)

  const periodCount = Math.max(sortedPeriods.length, 1)

  return (
    <div className="relative hidden max-w-full min-w-0 overflow-x-auto rounded-lg border md:block">
      <div
        className="grid w-full min-w-0"
        style={{
          gridTemplateColumns: `minmax(6.5rem, 9rem) repeat(${periodCount}, minmax(0, 1fr))`,
        }}
      >
        <div className="sticky left-0 z-[1] border-b border-r bg-background p-2 text-xs font-medium shadow-[4px_0_6px_-2px_rgba(0,0,0,0.08)]">
          Day / Date
        </div>
        {sortedPeriods.map((period) => (
          <div key={period.id} className="border-b border-r p-2 text-xs">
            <div className="font-medium">{period.label}</div>
            <div className="text-muted-foreground">
              {period.startTime} - {period.endTime}
            </div>
            {period.status === "suspended" ? <Badge variant="secondary">Suspended</Badge> : null}
          </div>
        ))}
        {days.map((day) => (
          <div key={day.date} className="contents">
            <div
              className={cn(
                "sticky left-0 z-[1] border-b border-r bg-background p-2 text-sm shadow-[4px_0_6px_-2px_rgba(0,0,0,0.08)]",
                day.isToday && "bg-accent",
              )}
            >
              <div className="font-medium">{formatDisplayDate(day.date)}</div>
              <div className="text-muted-foreground text-xs">{day.weekday}</div>
              {day.isToday ? <Badge className="mt-1">Today</Badge> : null}
            </div>
            {day.holiday ? (
              <div
                className="flex items-center border-b bg-accent px-4 py-3 text-sm text-accent-foreground"
                style={{ gridColumn: `2 / span ${sortedPeriods.length}` }}
              >
                Holiday - {day.holiday.title} - {day.weekday}, {formatDisplayDate(day.date)}
                {day.holiday.description ? (
                  <span className="ml-2 text-xs opacity-80">{day.holiday.description}</span>
                ) : null}
              </div>
            ) : (
              sortedPeriods.map((period) => {
                const slot = day.slots.find((item) => item.periodId === period.id)
                return (
                  <div
                    key={`${day.date}:${period.id}`}
                    className={cn(
                      "min-h-28 border-b border-r p-1.5",
                      period.periodType !== "teaching" && "bg-muted/40",
                    )}
                  >
                    {period.periodType !== "teaching" ? (
                      <p className="text-muted-foreground px-1 py-2 text-xs">{period.label}</p>
                    ) : null}
                    {slot?.kind === "period_suspended" ? (
                      <p className="text-muted-foreground px-1 py-2 text-xs">Period suspended</p>
                    ) : null}
                    <div className="flex flex-col gap-1.5">
                      {slot?.cards.map((card) => (
                        <PortalTimetableCardView
                          key={`${card.entryId}:${day.date}:${period.id}`}
                          card={card}
                          role={role}
                        />
                      ))}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

export function PortalTimetableMobile({
  days,
  selectedDate,
  onSelectDate,
  periods,
  role,
}: {
  days: PortalTimetableDay[]
  selectedDate: string
  onSelectDate: (date: string) => void
  periods: PortalPeriodOption[]
  role: "teacher" | "student" | "parent"
}) {
  const sortedPeriods = [...periods].sort((a, b) => a.sortOrder - b.sortOrder)
  const day = days.find((item) => item.date === selectedDate) ?? days[0]

  return (
    <div className="flex flex-col gap-3 md:hidden">
      <div className="flex gap-2 overflow-x-auto pb-1">
        {days.map((item) => (
          <Button
            key={item.date}
            variant={item.date === day?.date ? "default" : "outline"}
            size="sm"
            onClick={() => onSelectDate(item.date)}
          >
            {item.weekday.slice(0, 3)} {formatDisplayDate(item.date).slice(0, 5)}
          </Button>
        ))}
      </div>
      {day?.holiday ? (
        <div className="rounded-lg bg-accent p-4 text-sm text-accent-foreground">
          Holiday - {day.holiday.title} - {day.weekday}, {formatDisplayDate(day.date)}
          {day.holiday.description ? <p className="mt-1 text-xs opacity-80">{day.holiday.description}</p> : null}
        </div>
      ) : day ? (
        <div className="flex flex-col gap-2">
          {sortedPeriods.map((period) => {
            const slot = day.slots.find((item) => item.periodId === period.id)
            return (
              <div key={period.id} className="rounded-lg border p-3">
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span className="font-medium">{period.label}</span>
                  <span className="text-muted-foreground text-xs">
                    {period.startTime} - {period.endTime}
                  </span>
                </div>
                {period.periodType !== "teaching" ? <p className="text-muted-foreground text-xs">{period.label}</p> : null}
                {slot?.kind === "period_suspended" ? <p className="text-muted-foreground text-xs">Period suspended</p> : null}
                <div className="flex flex-col gap-2">
                  {slot?.cards.map((card) => (
                    <PortalTimetableCardView
                      key={`${card.entryId}:${day.date}:${period.id}`}
                      card={card}
                      role={role}
                    />
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <p className="text-muted-foreground text-sm">No timetable is available for this week.</p>
      )}
    </div>
  )
}