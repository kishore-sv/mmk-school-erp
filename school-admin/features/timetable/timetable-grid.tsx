"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "cn"
import { formatDisplayDate } from "@/lib/format-display-date"
import type { EffectiveDay, PeriodOption, TimetableCard } from "./types"
import { TimetableCardView, type TimetableCardActions } from "./timetable-card"

export function TimetableGrid({
  periods,
  days,
  dragOver,
  onOpenCard,
  cardActions,
  onDragStart,
  onDragEnd,
  onDragOverCell,
  onDropCell,
  onEmptyCell,
}: {
  periods: PeriodOption[]
  days: EffectiveDay[]
  dragOver: string | null
  onOpenCard: (card: TimetableCard, date: string, periodId: string) => void
  cardActions: (card: TimetableCard, date: string, periodId: string) => TimetableCardActions
  onDragStart: (card: TimetableCard, date: string, periodId: string) => void
  onDragEnd: () => void
  onDragOverCell: (date: string, periodId: string, allowed: boolean) => void
  onDropCell: (date: string, periodId: string) => void
  onEmptyCell: (date: string, periodId: string) => void
}) {
  return (
    <div className="relative hidden min-w-0 w-full overflow-x-auto rounded-lg border md:block">
      <div
        className="grid min-w-[960px]"
        style={{ gridTemplateColumns: `10.5rem repeat(${Math.max(periods.length, 1)}, minmax(11rem, 1fr))` }}
      >
        <div className="sticky left-0 z-[1] border-b border-r bg-background p-2 text-xs font-medium shadow-[4px_0_6px_-2px_rgba(0,0,0,0.08)]">
          Day / Date
        </div>
        {periods.map((period) => (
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
                style={{ gridColumn: `2 / span ${periods.length}` }}
              >
                Holiday - {day.holiday.title} - {day.weekday}, {formatDisplayDate(day.date)}
                {day.holiday.description ? <span className="ml-2 text-xs opacity-80">{day.holiday.description}</span> : null}
              </div>
            ) : (
              periods.map((period) => {
                const slot = day.slots.find((item) => item.periodId === period.id)
                const allowed = period.periodType === "teaching" && period.status === "active" && slot?.kind !== "period_suspended"
                const key = `${day.date}:${period.id}`
                return (
                  <div
                    key={key}
                    onDragEnter={(event) => {
                      if (!allowed) {
                        return
                      }
                      event.preventDefault()
                      onDragOverCell(day.date, period.id, true)
                    }}
                    onDragOver={(event) => {
                      if (!allowed) {
                        return
                      }
                      event.preventDefault()
                      event.dataTransfer.dropEffect = "move"
                      onDragOverCell(day.date, period.id, true)
                    }}
                    onDragLeave={(event) => {
                      const related = event.relatedTarget
                      if (related instanceof Node && event.currentTarget.contains(related)) {
                        return
                      }
                      onDragOverCell("", "", false)
                    }}
                    onDrop={(event) => {
                      event.preventDefault()
                      if (allowed) {
                        onDropCell(day.date, period.id)
                      }
                    }}
                    className={cn(
                      "min-h-28 border-b border-r p-1.5 transition-colors",
                      dragOver === key && allowed && "bg-primary/5 ring-2 ring-primary ring-inset",
                      !allowed && period.periodType !== "teaching" && "bg-muted/40",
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
                        <TimetableCardView
                          key={`${card.entryId}:${day.date}:${period.id}`}
                          card={card}
                          draggable
                          actions={cardActions(card, day.date, period.id)}
                          onDragStart={(item) => onDragStart(item, day.date, period.id)}
                          onDragEnd={onDragEnd}
                        />
                      ))}
                    </div>
                    {period.periodType === "teaching" && slot?.cards.length === 0 && slot.kind !== "period_suspended" ? (
                      <Button variant="ghost" size="sm" className="mt-1 w-full" onClick={() => onEmptyCell(day.date, period.id)}>
                        Add class
                      </Button>
                    ) : null}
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

export function TimetableMobile({
  days,
  selectedDate,
  onSelectDate,
  onOpenCard,
  cardActions,
  onEmptyCell,
  periods,
}: {
  days: EffectiveDay[]
  selectedDate: string
  onSelectDate: (date: string) => void
  onOpenCard: (card: TimetableCard, date: string, periodId: string) => void
  cardActions: (card: TimetableCard, date: string, periodId: string) => TimetableCardActions
  onEmptyCell: (date: string, periodId: string) => void
  periods: PeriodOption[]
}) {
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
          {periods.map((period) => {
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
                    <TimetableCardView
                      key={`${card.entryId}:${day.date}:${period.id}`}
                      card={card}
                      actions={cardActions(card, day.date, period.id)}
                    />
                  ))}
                </div>
                {period.periodType === "teaching" && slot && slot.cards.length === 0 && slot.kind !== "period_suspended" ? (
                  <Button variant="outline" className="mt-2 w-full" onClick={() => onEmptyCell(day.date, period.id)}>
                    Add class
                  </Button>
                ) : null}
              </div>
            )
          })}
        </div>
      ) : (
        <p className="text-muted-foreground text-sm">Choose a class section or teacher to see the week.</p>
      )}
    </div>
  )
}
