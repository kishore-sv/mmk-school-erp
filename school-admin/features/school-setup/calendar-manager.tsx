"use client"

import { useCallback, useEffect, useMemo, useState, type Dispatch, type SetStateAction } from "react"

import { ConfirmDialog } from "@/components/confirm-dialog"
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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Time12Field } from "@/components/time-12-field"
import { api, type ApiFailure } from "@/lib/api"
import { formatApiFailureDescription } from "@/lib/format-api-error"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { defaultTime12h, formatTime12h } from "@/lib/time"
import { IconChevronLeft, IconChevronRight, IconChevronsLeft, IconChevronsRight } from "@tabler/icons-react"

type CalendarEntry = {
  id: string
  kind: "holiday" | "event"
  title: string
  description: string | null
  startDate: string
  endDate: string
  startTime: string | null
  endTime: string | null
  allDay: boolean
  source: "custom" | "default_indian"
  defaultKey: string | null
  editable: boolean
  scope: string
}

type CalendarSettings = { useDefaultIndianHolidays: boolean }

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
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

/** Deterministic (no locale) so SSR and client `title` attributes match. */
function formatLongDate(iso: string) {
  const [yearRaw, monthRaw, dayRaw] = iso.split("-")
  const year = Number(yearRaw)
  const month = Number(monthRaw)
  const day = Number(dayRaw)
  if (!year || !month || !day) {
    return iso
  }
  const weekday = WEEKDAYS_LONG[new Date(year, month - 1, day).getDay()]
  return `${weekday}, ${day} ${MONTHS[month - 1]} ${year}`
}

function entriesForDay(entries: CalendarEntry[], iso: string) {
  return entries.filter((entry) => entry.startDate <= iso && entry.endDate >= iso)
}

export function CalendarManager() {
  const today = new Date()
  const [year, setYear] = useState(today.getFullYear())
  const [month, setMonth] = useState(today.getMonth() + 1)
  const [entries, setEntries] = useState<CalendarEntry[]>([])
  const [settings, setSettings] = useState<CalendarSettings>({ useDefaultIndianHolidays: true })
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [selected, setSelected] = useState<CalendarEntry | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [addForDate, setAddForDate] = useState<string | null>(null)
  const [editorKind, setEditorKind] = useState<"holiday" | "event">("holiday")
  const [confirmRemoveEntry, setConfirmRemoveEntry] = useState(false)
  const [confirmHideDefault, setConfirmHideDefault] = useState(false)
  const [holidayConflict, setHolidayConflict] = useState<{
    title: string
    description: string
    retry: "entry" | "defaults"
  } | null>(null)
  const [form, setForm] = useState({
    title: "",
    description: "",
    startDate: "",
    endDate: "",
    allDay: true,
    startTime: defaultTime12h(9, 0),
    endTime: defaultTime12h(17, 0),
    hidden: false,
  })

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [monthData, settingsData] = await Promise.all([
        api<{ entries: CalendarEntry[]; settings: CalendarSettings }>(`/calendar/month?year=${year}&month=${month}`),
        api<{ settings: CalendarSettings }>("/calendar/settings"),
      ])
      setEntries(monthData.entries)
      setSettings(settingsData.settings)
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
    const first = new Date(year, month - 1, 1)
    const lastDay = new Date(year, month, 0).getDate()
    const startPad = first.getDay()
    const cells: Array<{ iso: string | null; day: number | null }> = []
    for (let index = 0; index < startPad; index += 1) {
      cells.push({ iso: null, day: null })
    }
    for (let day = 1; day <= lastDay; day += 1) {
      const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
      cells.push({ iso, day })
    }
    return cells
  }, [month, year])

  function shiftMonth(delta: number) {
    let nextMonth = month + delta
    let nextYear = year
    while (nextMonth < 1) {
      nextMonth += 12
      nextYear -= 1
    }
    while (nextMonth > 12) {
      nextMonth -= 12
      nextYear += 1
    }
    setMonth(nextMonth)
    setYear(nextYear)
  }

  async function toggleDefaults(acknowledgeTimetable = false) {
    const next = !settings.useDefaultIndianHolidays
    setPending(true)
    try {
      const result = await api<{ settings: CalendarSettings }>("/calendar/settings", {
        method: "PATCH",
        body: JSON.stringify({
          useDefaultIndianHolidays: next,
          timetableResolution: acknowledgeTimetable ? "acknowledge" : undefined,
        }),
      })
      setSettings(result.settings)
      notifySuccess(
        next ? "Default Indian holidays enabled" : "Default Indian holidays disabled",
        next
          ? "National holidays appear automatically. You can still edit or hide individual dates."
          : "Only your custom holidays and events will appear on the calendar.",
      )
      setHolidayConflict(null)
      await load()
    } catch (caught) {
      const failure = caught as ApiFailure
      if (failure.code === "HOLIDAY_TIMETABLE_CONFLICT") {
        setHolidayConflict({
          title: failure.message ?? "National holidays overlap with scheduled classes.",
          description: formatApiFailureDescription(caught),
          retry: "defaults",
        })
        return
      }
      notifyApiFailure(caught, "Calendar settings were not updated")
    } finally {
      setPending(false)
    }
  }

  function openCreate(kind: "holiday" | "event", dateIso?: string) {
    setSelected(null)
    setEditorKind(kind)
    const iso = dateIso ?? `${year}-${String(month).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`
    setForm({
      title: "",
      description: "",
      startDate: iso,
      endDate: iso,
      allDay: kind === "holiday",
      startTime: defaultTime12h(9, 0),
      endTime: defaultTime12h(17, 0),
      hidden: false,
    })
    setEditorOpen(true)
  }

  function startCreateOnDate(iso: string, kind: "holiday" | "event") {
    setAddForDate(null)
    openCreate(kind, iso)
  }

  function openEdit(entry: CalendarEntry) {
    setSelected(entry)
    setEditorKind(entry.kind)
    setForm({
      title: entry.title,
      description: entry.description ?? "",
      startDate: entry.startDate,
      endDate: entry.endDate,
      allDay: entry.allDay,
      startTime: entry.startTime ? formatTime12h(entry.startTime) : defaultTime12h(9, 0),
      endTime: entry.endTime ? formatTime12h(entry.endTime) : defaultTime12h(17, 0),
      hidden: false,
    })
    setEditorOpen(true)
  }

  async function saveEntry(acknowledgeTimetable = false) {
    setPending(true)
    const payload = {
      kind: editorKind,
      title: form.title.trim(),
      description: form.description.trim() || undefined,
      startDate: form.startDate,
      endDate: form.endDate,
      allDay: form.allDay,
      startTime: form.allDay ? undefined : form.startTime,
      endTime: form.allDay ? undefined : form.endTime,
      timetableResolution: acknowledgeTimetable ? ("acknowledge" as const) : undefined,
    }
    try {
      if (selected?.source === "default_indian" && selected.defaultKey) {
        await api("/calendar/default-overrides", {
          method: "POST",
          body: JSON.stringify({
            defaultKey: selected.defaultKey,
            calendarYear: year,
            title: payload.title,
            description: payload.description,
            overrideDate: payload.startDate,
            hidden: form.hidden,
            timetableResolution: payload.timetableResolution,
          }),
        })
        notifySuccess(form.hidden ? "Default holiday hidden" : "Default holiday updated")
      } else if (selected && selected.source === "custom") {
        await api(`/calendar/entries/${selected.id}`, { method: "PATCH", body: JSON.stringify(payload) })
        notifySuccess("Calendar entry updated")
      } else {
        await api("/calendar/entries", { method: "POST", body: JSON.stringify(payload) })
        notifySuccess(editorKind === "holiday" ? "Holiday added" : "Event added")
      }
      setEditorOpen(false)
      setSelected(null)
      setHolidayConflict(null)
      await load()
    } catch (caught) {
      const failure = caught as ApiFailure
      if (failure.code === "HOLIDAY_TIMETABLE_CONFLICT") {
        setHolidayConflict({
          title: failure.message ?? "Classes are already scheduled on this holiday.",
          description: formatApiFailureDescription(caught),
          retry: "entry",
        })
        return
      }
      notifyApiFailure(caught, "Calendar entry was not saved")
    } finally {
      setPending(false)
    }
  }

  async function deleteSelected() {
    if (!selected || selected.source !== "custom") {
      return
    }
    setPending(true)
    try {
      await api(`/calendar/entries/${selected.id}`, { method: "DELETE" })
      notifySuccess("Calendar entry removed")
      setConfirmRemoveEntry(false)
      setSelected(null)
      await load()
    } catch (caught) {
      notifyApiFailure(caught, "Calendar entry was not removed")
    } finally {
      setPending(false)
    }
  }

  async function hideDefault() {
    if (!selected?.defaultKey) {
      return
    }
    setPending(true)
    try {
      await api("/calendar/default-overrides", {
        method: "POST",
        body: JSON.stringify({ defaultKey: selected.defaultKey, calendarYear: year, hidden: true }),
      })
      notifySuccess("Default holiday hidden")
      setConfirmHideDefault(false)
      setSelected(null)
      await load()
    } catch (caught) {
      notifyApiFailure(caught, "Holiday was not hidden")
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex max-w-6xl flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Academic calendar</CardTitle>
          <CardDescription>
            Holidays and events configured here will be published to the student portal and mobile app.
            Institution-wide dates are shown for every role. Click a day to add a holiday or special event.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CalendarLegend />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={settings.useDefaultIndianHolidays}
                disabled={pending}
                onChange={() => void toggleDefaults()}
              />
              Use default Indian national holidays
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <Button type="button" size="icon-sm" variant="outline" onClick={() => setYear((y) => y - 1)}>
                <IconChevronsLeft className="size-4" />
              </Button>
              <Button type="button" size="icon-sm" variant="outline" onClick={() => shiftMonth(-1)}>
                <IconChevronLeft className="size-4" />
              </Button>
              <span className="min-w-40 text-center font-medium">
                {MONTHS[month - 1]} {year}
              </span>
              <Button type="button" size="icon-sm" variant="outline" onClick={() => shiftMonth(1)}>
                <IconChevronRight className="size-4" />
              </Button>
              <Button type="button" size="icon-sm" variant="outline" onClick={() => setYear((y) => y + 1)}>
                <IconChevronsRight className="size-4" />
              </Button>
            </div>
            <CalendarActions onHoliday={() => openCreate("holiday")} onEvent={() => openCreate("event")} pending={pending} />
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="w-fit"
            onClick={() => {
              setYear(today.getFullYear())
              setMonth(today.getMonth() + 1)
            }}
          >
            Today
          </Button>
        </CardContent>
      </Card>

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
            const isToday =
              cell.iso ===
              `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`
            return (
              <button
                key={cell.iso}
                type="button"
                title={`Add holiday or event on ${formatLongDate(cell.iso)}`}
                className={`min-h-28 border-b border-r p-1 text-left transition-colors hover:bg-muted/50 ${
                  isToday ? "bg-amber-50/80" : "bg-background"
                }`}
                onClick={() => setAddForDate(cell.iso)}
              >
                <div className="text-muted-foreground mb-1 text-xs font-medium">{cell.day}</div>
                <div className="flex flex-col gap-1">
                  {dayEntries.slice(0, 3).map((entry) => (
                    <span
                      key={`${entry.id}-${cell.iso}`}
                      role="button"
                      tabIndex={0}
                      className={`rounded px-1 py-0.5 text-[10px] leading-tight ${
                        entry.kind === "holiday"
                          ? "border border-rose-200 bg-rose-50 text-rose-950"
                          : "border border-sky-200 bg-sky-50 text-sky-950"
                      }`}
                      onClick={(event) => {
                        event.stopPropagation()
                        setSelected(entry)
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault()
                          event.stopPropagation()
                          setSelected(entry)
                        }
                      }}
                    >
                      {entry.title}
                    </span>
                  ))}
                  {dayEntries.length > 3 ? (
                    <span className="text-muted-foreground text-[10px]">+{dayEntries.length - 3} more</span>
                  ) : null}
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {loading ? <p className="text-muted-foreground text-sm">Loading calendar...</p> : null}

      <Dialog open={addForDate !== null} onOpenChange={(open) => !open && setAddForDate(null)}>
        {addForDate ? (
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle>Add to this day</DialogTitle>
              <DialogDescription>{formatLongDate(addForDate)}</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-2">
              <Button type="button" variant="outline" onClick={() => startCreateOnDate(addForDate, "holiday")}>
                Add holiday
              </Button>
              <Button type="button" onClick={() => startCreateOnDate(addForDate, "event")}>
                Add special event
              </Button>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>

      <Dialog open={selected !== null && !editorOpen} onOpenChange={(open) => !open && setSelected(null)}>
        {selected ? (
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className={selected.kind === "holiday" ? "text-rose-700" : "text-sky-800"}>
                {selected.title}
              </DialogTitle>
              <DialogDescription className="flex flex-wrap items-center gap-2 pt-1">
                <StatusBadge value={selected.kind} />
                <span className="text-xs uppercase tracking-wide text-muted-foreground">{selected.scope}</span>
                {selected.source === "default_indian" ? (
                  <span className="text-xs text-muted-foreground">Default Indian holiday</span>
                ) : null}
              </DialogDescription>
            </DialogHeader>
            <CalendarEntryDetail selected={selected} />
            <DialogFooter className="gap-2 sm:justify-between">
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" onClick={() => openEdit(selected)}>
                  Edit
                </Button>
                {selected.source === "custom" ? (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={pending}
                    onClick={() => setConfirmRemoveEntry(true)}
                  >
                    Remove
                  </Button>
                ) : (
                  <Button type="button" variant="outline" disabled={pending} onClick={() => setConfirmHideDefault(true)}>
                    Hide default
                  </Button>
                )}
              </div>
              <Button type="button" onClick={() => setSelected(null)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        ) : null}
      </Dialog>

      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {selected
                ? selected.source === "default_indian"
                  ? "Edit default holiday"
                  : "Edit calendar entry"
                : editorKind === "holiday"
                  ? "Add holiday"
                  : "Add event"}
            </DialogTitle>
          </DialogHeader>
          <CalendarEntryForm form={form} setForm={setForm} showHide={selected?.source === "default_indian"} />
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button type="button" disabled={pending} onClick={() => void saveEntry()}>
              {pending ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmRemoveEntry}
        onOpenChange={(open) => {
          if (!open && !pending) {
            setConfirmRemoveEntry(false)
          }
        }}
        title="Remove calendar entry?"
        description="This holiday or event will be removed from the school calendar."
        confirmLabel="Remove entry"
        pending={pending}
        onConfirm={deleteSelected}
      />

      <ConfirmDialog
        open={confirmHideDefault}
        onOpenChange={(open) => {
          if (!open && !pending) {
            setConfirmHideDefault(false)
          }
        }}
        title="Hide default holiday?"
        description="This national holiday will be hidden for the selected calendar year. You can restore it from the default holiday editor."
        confirmLabel="Hide holiday"
        pending={pending}
        onConfirm={hideDefault}
      />

      <ConfirmDialog
        open={holidayConflict !== null}
        onOpenChange={(open) => {
          if (!open && !pending) {
            setHolidayConflict(null)
          }
        }}
        title={holidayConflict?.title ?? "Holiday affects the timetable"}
        description={
          holidayConflict?.description ??
          "Classes are already scheduled on this date. The timetable will show a full-day holiday and keep those classes on record."
        }
        confirmLabel="Keep holiday and acknowledge classes"
        destructive={false}
        pending={pending}
        onConfirm={() => {
          if (holidayConflict?.retry === "defaults") {
            void toggleDefaults(true)
          } else {
            void saveEntry(true)
          }
        }}
      />
    </div>
  )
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

function CalendarActions({
  onHoliday,
  onEvent,
  pending,
}: {
  onHoliday: () => void
  onEvent: () => void
  pending: boolean
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" size="sm" variant="outline" disabled={pending} onClick={onHoliday}>
        Add holiday
      </Button>
      <Button type="button" size="sm" disabled={pending} onClick={onEvent}>
        Add event
      </Button>
    </div>
  )
}

function CalendarEntryDetail({ selected }: { selected: CalendarEntry }) {
  return (
    <div className="flex flex-col gap-3 text-sm">
      <p>{formatLongDate(selected.startDate)}</p>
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
      ) : null}
    </div>
  )
}

function CalendarEntryForm({
  form,
  setForm,
  showHide,
}: {
  form: {
    title: string
    description: string
    startDate: string
    endDate: string
    allDay: boolean
    startTime: string
    endTime: string
    hidden: boolean
  }
  setForm: Dispatch<SetStateAction<typeof form>>
  showHide?: boolean
}) {
  return (
    <div className="grid gap-3">
      <div className="flex flex-col gap-2">
        <Label htmlFor="cal-title">Title</Label>
        <Input
          id="cal-title"
          value={form.title}
          onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
          required
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          label="Start date"
          type="date"
          value={form.startDate}
          onChange={(value: string) => setForm((c) => ({ ...c, startDate: value }))}
        />
        <FormField
          label="End date"
          type="date"
          value={form.endDate}
          onChange={(value: string) => setForm((c) => ({ ...c, endDate: value }))}
        />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={form.allDay}
          onChange={(event) => setForm((c) => ({ ...c, allDay: event.target.checked }))}
        />
        All day
      </label>
      {!form.allDay ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Time12Field
            id="event-start"
            label="Start time"
            value={form.startTime}
            onChange={(v) => setForm((c) => ({ ...c, startTime: v }))}
          />
          <Time12Field
            id="event-end"
            label="End time"
            value={form.endTime}
            onChange={(v) => setForm((c) => ({ ...c, endTime: v }))}
          />
        </div>
      ) : null}
      <FormField
        label="Description (optional)"
        required={false}
        value={form.description}
        onChange={(value: string) => setForm((c) => ({ ...c, description: value }))}
      />
      {showHide ? (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.hidden}
            onChange={(event) => setForm((c) => ({ ...c, hidden: event.target.checked }))}
          />
          Hide this default holiday for this year
        </label>
      ) : null}
    </div>
  )
}

function FormField({
  label,
  value,
  onChange,
  type = "text",
  required = true,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
  required?: boolean
}) {
  const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-")
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={type} value={value} required={required} onChange={(event) => onChange(event.target.value)} />
    </div>
  )
}