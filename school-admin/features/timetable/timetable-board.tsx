"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { IconCalendar, IconChevronLeft, IconChevronRight, IconFilter } from "@tabler/icons-react"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { ListEmptyState } from "@/components/list-empty-state"
import { Button } from "@/components/ui/button"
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { academicYearSelectLabel, academicYearSelectOptions } from "@/lib/academic-year-select-label"
import { api } from "@/lib/api"
import { sectionSelectOptions } from "@/lib/section-select-label"
import { formatDisplayDate, formatDisplayDateLong, formatWeekRangeLong } from "@/lib/format-display-date"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { formatTimetableApiError, TimetableInlineError } from "./timetable-inline-error"
import { addDays, dayOfWeek, schoolToday, startOfWeek, WEEKDAYS } from "./dates"
import { TimetableGrid, TimetableMobile } from "./timetable-grid"
import {
  SUSPEND_REASONS,
  type EffectiveTimetable,
  type TimetableCard,
  type TimetableOptions,
  type TimetableView,
} from "./types"

type Draft = {
  entryId?: string
  revision?: number
  academicYearId: string
  sectionId: string
  subjectId: string
  teacherId: string
  roomId: string
  periodId: string
  schedule: "weekly" | "date"
  dayOfWeek: number
  date: string
  notes: string
}

const emptyDraft = (yearId: string, date: string, periodId: string, sectionId: string): Draft => ({
  academicYearId: yearId,
  sectionId,
  subjectId: "",
  teacherId: "",
  roomId: "",
  periodId,
  schedule: "weekly",
  dayOfWeek: dayOfWeek(date),
  date,
  notes: "",
})

export function TimetableBoard({
  initialView,
  structureVersion = 0,
}: {
  initialView: TimetableView
  structureVersion?: number
}) {
  const [view, setView] = useState<TimetableView>(initialView)

  useEffect(() => {
    setView(initialView)
  }, [initialView])
  const [options, setOptions] = useState<TimetableOptions | null>(null)
  const [yearId, setYearId] = useState("")
  const [gradeId, setGradeId] = useState("")
  const [sectionId, setSectionId] = useState("")
  const [teacherId, setTeacherId] = useState("")
  const [subjectId, setSubjectId] = useState("")
  const [roomId, setRoomId] = useState("")
  const [status, setStatus] = useState("")
  const [query, setQuery] = useState("")
  const [weekStart, setWeekStart] = useState(() => startOfWeek(schoolToday()))
  const [selectedDate, setSelectedDate] = useState(() => schoolToday())
  const [board, setBoard] = useState<EffectiveTimetable | null>(null)
  const [loading, setLoading] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [pending, setPending] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [drag, setDrag] = useState<{ card: TimetableCard; fromDate: string; fromPeriodId: string } | null>(null)
  const dragRef = useRef<{ card: TimetableCard; fromDate: string; fromPeriodId: string } | null>(null)
  const [dragOver, setDragOver] = useState<string | null>(null)
  const [moveTarget, setMoveTarget] = useState<{
    card: TimetableCard
    fromDate: string
    fromPeriodId: string
    targetDate: string
    targetPeriodId: string
  } | null>(null)
  const [moveScope, setMoveScope] = useState<"occurrence" | "future" | "series">("occurrence")
  const [suspendCard, setSuspendCard] = useState<{ card: TimetableCard; date: string } | null>(null)
  const [suspendScope, setSuspendScope] = useState<"occurrence" | "section_period" | "teacher_period" | "room_period" | "school_period">("occurrence")
  const [suspendReason, setSuspendReason] = useState<string>("teacher_unavailable")
  const [suspendNote, setSuspendNote] = useState("")
  const [suspendPreview, setSuspendPreview] = useState<string>("")
  const [archiveId, setArchiveId] = useState<Draft | null>(null)
  const [editScope, setEditScope] = useState<"occurrence" | "future" | "series">("occurrence")
  const [historyCard, setHistoryCard] = useState<TimetableCard | null>(null)
  const [historyEvents, setHistoryEvents] = useState<Array<{ action: string; createdAt: string }>>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [draftError, setDraftError] = useState<string | null>(null)
  const [moveError, setMoveError] = useState<string | null>(null)
  const [suspendError, setSuspendError] = useState<string | null>(null)
  const weekPickerRef = useRef<HTMLInputElement>(null)

  const weekEnd = addDays(weekStart, 6)

  const activeYear = useMemo(
    () => options?.academicYears.find((item) => item.id === yearId) ?? board?.academicYear ?? null,
    [options?.academicYears, yearId, board?.academicYear],
  )

  function shiftWeek(deltaDays: number) {
    setWeekStart((current) => addDays(current, deltaDays))
    setSelectedDate((current) => addDays(current, deltaDays))
  }

  function jumpToWeek(date: string) {
    setWeekStart(startOfWeek(date))
    setSelectedDate(date)
  }

  useEffect(() => {
    let cancelled = false
    async function loadOptions() {
      try {
        const result = await api<TimetableOptions>(`/timetable/options${yearId ? `?academicYearId=${yearId}` : ""}`)
        if (cancelled) {
          return
        }
        setOptions(result)
        if (!yearId && result.academicYearId) {
          setYearId(result.academicYearId)
        }
        setRefresh((value) => value + 1)
      } catch (caught) {
        notifyApiFailure(caught, "Timetable options could not be loaded")
      }
    }
    void loadOptions()
    return () => {
      cancelled = true
    }
  }, [yearId, structureVersion])

  useEffect(() => {
    if (!yearId) {
      return
    }
    const needsSection = view === "section" && !sectionId && !gradeId
    const needsTeacher = view === "teacher" && !teacherId
    if (needsSection || needsTeacher) {
      setBoard(null)
      return
    }
    const params = new URLSearchParams({
      academicYearId: yearId,
      from: weekStart,
      to: weekEnd,
    })
    if (view === "section" && sectionId) {
      params.set("sectionId", sectionId)
    } else if (view === "section" && gradeId) {
      params.set("gradeId", gradeId)
    }
    if (view === "teacher" && teacherId) {
      params.set("teacherId", teacherId)
    }
    if (view === "teacher" && sectionId) {
      params.set("sectionId", sectionId)
    }
    if (subjectId) {
      params.set("subjectId", subjectId)
    }
    if (roomId) {
      params.set("roomId", roomId)
    }
    if (status) {
      params.set("status", status)
    }
    if (query.trim()) {
      params.set("q", query.trim())
    }
    let cancelled = false
    setLoading(true)
    void api<EffectiveTimetable>(`/timetable/effective?${params.toString()}`)
      .then((result) => {
        if (!cancelled) {
          setBoard(result)
          if (!result.days.some((day) => day.date === selectedDate) && result.days[0]) {
            setSelectedDate(result.days[0].date)
          }
        }
      })
      .catch((caught) => notifyApiFailure(caught, "Timetable could not be loaded"))
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [yearId, view, sectionId, gradeId, teacherId, subjectId, roomId, status, query, weekStart, weekEnd, refresh])

  const grades = options?.grades ?? []
  const sections = useMemo(
    () => (options?.sections ?? []).filter((section) => !gradeId || section.gradeId === gradeId),
    [options, gradeId],
  )
  const sectionFieldOptions = useMemo(
    () => sectionSelectOptions(sections, grades),
    [sections, grades],
  )
  const draftSectionOptions = useMemo(() => {
    const list = (options?.sections ?? []).filter(
      (item) => !gradeId || item.gradeId === gradeId || item.id === draft?.sectionId,
    )
    return sectionSelectOptions(list, grades)
  }, [options?.sections, gradeId, draft?.sectionId, grades])
  const periods = useMemo(() => {
    const list = board?.periods ?? options?.periods ?? []
    return [...list].sort((a, b) => a.sortOrder - b.sortOrder)
  }, [board?.periods, options?.periods])
  const teachingPeriods = periods.filter((period) => period.periodType === "teaching" && period.status === "active")
  const activeRooms = (options?.rooms ?? []).filter((room) => room.status === "active")
  const year = activeYear

  const weekOutsideAcademicYear = Boolean(
    year && (weekEnd < year.startDate || weekStart > year.endDate || weekStart < year.startDate || weekEnd > year.endDate),
  )

  function eligibleTeachers(subject: string, section: string) {
    const grade = options?.sections.find((item) => item.id === section)?.gradeId
    return (options?.teachers ?? []).filter((teacher) =>
      teacher.subjects.some(
        (assignment) =>
          assignment.subjectId === subject &&
          (assignment.gradeId === null || assignment.gradeId === grade) &&
          (assignment.sectionId === null || assignment.sectionId === section),
      ),
    )
  }

  function openCreate(date: string, periodId: string) {
    if (!yearId) {
      return
    }
    setSuspendCard(null)
    setDraft(emptyDraft(yearId, date, periodId, sectionId))
  }

  function openCard(card: TimetableCard, date: string, periodId: string) {
    setDraftError(null)
    setEditScope("occurrence")
    setSuspendCard({ card, date })
    setDraft({
      entryId: card.entryId,
      revision: card.revision,
      academicYearId: yearId,
      sectionId: card.sectionId,
      subjectId: card.subjectId,
      teacherId: card.teacherId,
      roomId: card.roomId,
      periodId,
      schedule: card.schedule,
      dayOfWeek: dayOfWeek(card.originDate),
      date: card.schedule === "date" ? card.originDate : date,
      notes: card.notes ?? "",
    })
  }

  function bump() {
    setRefresh((value) => value + 1)
  }

  async function saveDraft() {
    if (!draft) {
      return
    }
    setPending(true)
    setDraftError(null)
    const body: Record<string, unknown> = {
      academicYearId: draft.academicYearId,
      sectionId: draft.sectionId,
      subjectId: draft.subjectId,
      teacherId: draft.teacherId,
      roomId: draft.roomId,
      periodId: draft.periodId,
      schedule: draft.schedule,
      dayOfWeek: draft.schedule === "weekly" ? draft.dayOfWeek : undefined,
      date: draft.schedule === "date" ? draft.date : undefined,
      notes: draft.notes.trim() || undefined,
      revision: draft.revision,
    }
    if (draft.entryId && draft.schedule === "weekly" && suspendCard) {
      body.changeScope = editScope
      body.occurrenceDate = suspendCard.date
      body.fromPeriodId = draft.periodId
    }
    try {
      if (draft.entryId) {
        await api(`/timetable/entries/${draft.entryId}`, { method: "PATCH", body: JSON.stringify(body) })
        notifySuccess("Class updated")
      } else {
        await api("/timetable/entries", { method: "POST", body: JSON.stringify(body) })
        notifySuccess("Class scheduled")
      }
      setDraft(null)
      bump()
    } catch (caught) {
      setDraftError(formatTimetableApiError(caught))
    } finally {
      setPending(false)
    }
  }

  async function confirmMove() {
    if (!moveTarget) {
      return
    }
    setPending(true)
    setMoveError(null)
    try {
      await api(`/timetable/entries/${moveTarget.card.entryId}/move`, {
        method: "POST",
        body: JSON.stringify({
          scope: moveTarget.card.schedule === "date" ? "occurrence" : moveScope,
          occurrenceDate: moveTarget.fromDate,
          fromPeriodId: moveTarget.fromPeriodId,
          targetDate: moveTarget.targetDate,
          targetPeriodId: moveTarget.targetPeriodId,
          revision: moveTarget.card.revision,
        }),
      })
      notifySuccess("Class moved")
      setMoveTarget(null)
      setDrag(null)
      setDraft(null)
      bump()
    } catch (caught) {
      setMoveError(formatTimetableApiError(caught))
      setDrag(null)
    } finally {
      setPending(false)
    }
  }

  async function confirmSuspend() {
    if (!suspendCard || !draft?.periodId) {
      return
    }
    setPending(true)
    setSuspendError(null)
    try {
      const result = await api<{ applied: boolean; affectedCount: number }>(
        `/timetable/entries/${suspendCard.card.entryId}/suspend`,
        {
          method: "POST",
          body: JSON.stringify({
            occurrenceDate: suspendCard.date,
            fromPeriodId: draft.periodId,
            scope: suspendScope,
            reason: suspendReason,
            description: suspendNote.trim() || undefined,
            confirm: true,
            sectionId: suspendCard.card.sectionId,
            teacherId: suspendCard.card.teacherId,
            roomId: suspendCard.card.roomId,
          }),
        },
      )
      notifySuccess("Class suspended", `${result.affectedCount} class${result.affectedCount === 1 ? "" : "es"} updated.`)
      setSuspendCard(null)
      setSuspendPreview("")
      setDraft(null)
      bump()
    } catch (caught) {
      setSuspendError(formatTimetableApiError(caught))
    } finally {
      setPending(false)
    }
  }

  async function restoreCard(card: TimetableCard, date: string, periodId: string) {
    setPending(true)
    setDraftError(null)
    try {
      await api(`/timetable/entries/${card.entryId}/restore`, {
        method: "POST",
        body: JSON.stringify({
          occurrenceDate: date,
          fromPeriodId: periodId,
          revision: card.revision,
        }),
      })
      notifySuccess("Class restored")
      setDraft(null)
      bump()
    } catch (caught) {
      setDraftError(formatTimetableApiError(caught))
    } finally {
      setPending(false)
    }
  }

  function beginMove(card: TimetableCard, date: string, periodId: string) {
    setMoveError(null)
    setMoveScope("occurrence")
    setMoveTarget({
      card,
      fromDate: date,
      fromPeriodId: periodId,
      targetDate: date,
      targetPeriodId: periodId,
    })
  }

  async function openHistory(card: TimetableCard) {
    setHistoryCard(card)
    setHistoryLoading(true)
    try {
      const result = await api<{ events: Array<{ action: string; createdAt: string }> }>(
        `/timetable/entries/${card.entryId}/history`,
      )
      setHistoryEvents(result.events)
    } catch (caught) {
      notifyApiFailure(caught, "History could not be loaded")
      setHistoryCard(null)
    } finally {
      setHistoryLoading(false)
    }
  }

  function cardActions(card: TimetableCard, date: string, periodId: string) {
    return {
      onView: () => openCard(card, date, periodId),
      onEdit: () => openCard(card, date, periodId),
      onMove: () => beginMove(card, date, periodId),
      onSuspend: () => {
        openCard(card, date, periodId)
        setSuspendPreview("ready")
      },
      onRestore: card.suspended
        ? () => void restoreCard(card, date, periodId)
        : undefined,
      onHistory: () => void openHistory(card),
    }
  }

  async function confirmArchive() {
    if (!archiveId?.entryId || !archiveId.revision) {
      return
    }
    setPending(true)
    try {
      await api(`/timetable/entries/${archiveId.entryId}/archive`, {
        method: "POST",
        body: JSON.stringify({ revision: archiveId.revision }),
      })
      notifySuccess("Class archived")
      setArchiveId(null)
      setDraft(null)
      bump()
    } catch (caught) {
      notifyApiFailure(caught, "Class was not archived")
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex w-full min-w-0 max-w-full flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm">
          {year
            ? `Academic year ${
                "status" in year && typeof year.status === "string"
                  ? academicYearSelectLabel({ id: year.id, name: year.name, status: year.status })
                  : year.name
              }`
            : "Choose an academic year"}
        </p>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button variant="outline" size="icon" aria-label="Previous week" onClick={() => shiftWeek(-7)}>
            <IconChevronLeft />
          </Button>
          <p className="min-w-[min(100%,16rem)] px-1 text-center text-sm font-semibold sm:min-w-[22rem] sm:text-base">
            {formatWeekRangeLong(weekStart, weekEnd)}
          </p>
          <Button variant="outline" size="icon" aria-label="Next week" onClick={() => shiftWeek(7)}>
            <IconChevronRight />
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              const today = schoolToday()
              jumpToWeek(today)
            }}
          >
            Today
          </Button>
          <div
            className="relative inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-input bg-transparent shadow-xs"
            title="Jump to week"
          >
            <IconCalendar className="pointer-events-none size-4 text-foreground" aria-hidden />
            <Input
              ref={weekPickerRef}
              id="timetable-week-picker"
              type="date"
              value={selectedDate}
              aria-label="Choose a date to jump to that week"
              onChange={(event) => {
                const value = event.target.value
                if (!value) {
                  return
                }
                jumpToWeek(value)
              }}
              onClick={(event) => {
                if (typeof event.currentTarget.showPicker === "function") {
                  event.currentTarget.showPicker()
                }
              }}
              className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" className="md:hidden" onClick={() => setFiltersOpen(true)}>
          <IconFilter />
          Filters
        </Button>
      </div>

      <div className="hidden flex-wrap gap-3 md:grid md:grid-cols-4">
        <Field label="Academic year" value={yearId} onChange={setYearId} options={academicYearSelectOptions(options?.academicYears ?? [])} />
        {view === "section" ? (
          <>
            <Field label="Class" value={gradeId} onChange={(value) => { setGradeId(value); setSectionId("") }} options={(options?.grades ?? []).map((item) => ({ value: item.id, label: item.name }))} />
            <Field
              label="Section"
              value={sectionId}
              onChange={setSectionId}
              options={sectionFieldOptions}
              placeholder="Choose a section"
            />
          </>
        ) : (
          <Field label="Teacher" value={teacherId} onChange={setTeacherId} options={(options?.teachers ?? []).map((item) => ({ value: item.id, label: item.displayName }))} />
        )}
        <Field label="Subject" value={subjectId} onChange={setSubjectId} options={(options?.subjects ?? []).map((item) => ({ value: item.id, label: `${item.name} (${item.code})` }))} placeholder="All subjects" />
        <Field label="Room" value={roomId} onChange={setRoomId} options={activeRooms.map((item) => ({ value: item.id, label: item.name }))} placeholder="All rooms" />
        <Field label="Status" value={status} onChange={setStatus} options={[{ value: "scheduled", label: "Scheduled" }, { value: "suspended", label: "Suspended" }]} placeholder="All statuses" />
        <Label className="flex flex-col gap-1 text-sm">
          Search
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Subject, teacher, room" />
        </Label>
      </div>

      <div className="flex flex-wrap gap-3 text-xs">
        <span className="rounded-md border border-primary/20 bg-primary/10 px-2 py-1">Scheduled</span>
        <span className="rounded-md border bg-muted px-2 py-1 text-muted-foreground">Suspended</span>
        <span className="rounded-md bg-accent px-2 py-1 text-accent-foreground">Holiday</span>
      </div>

      {weekOutsideAcademicYear && year ? (
        <p className="rounded-lg border border-amber-300 bg-amber-100 px-3 py-2 text-sm font-medium text-amber-950">
          Part or all of this week is outside {year.name} ({formatDisplayDateLong(year.startDate)} to{" "}
          {formatDisplayDateLong(year.endDate)}). You can still browse any week; scheduled classes only show on in-year
          dates.
        </p>
      ) : null}

      {loading ? <p className="text-muted-foreground text-sm">Loading timetable...</p> : null}
      {!loading && (view === "section" ? !sectionId && !gradeId : !teacherId) ? (
        <div className="rounded-lg border border-dashed">
          <ListEmptyState
            size="md"
            title={view === "section" ? "Choose a section" : "Choose a teacher"}
            description={
              view === "section"
                ? "Pick an academic year, class, and section above. Each section has its own weekly timetable."
                : "Pick a teacher above to see every class assigned to them this week."
            }
            illustrationSrc={
              view === "section" ? "/illustrations/classes_empty.png" : "/illustrations/student_directory_empty.png"
            }
          />
        </div>
      ) : null}
      {board && !board.needsSelection ? (
        <>
          <TimetableGrid
            periods={periods}
            days={board.days}
            dragOver={dragOver}
            onOpenCard={openCard}
            cardActions={cardActions}
            onDragStart={(card, date, periodId) => {
              const payload = { card, fromDate: date, fromPeriodId: periodId }
              dragRef.current = payload
              setDrag(payload)
            }}
            onDragEnd={() => {
              dragRef.current = null
              setDrag(null)
              setDragOver(null)
            }}
            onDragOverCell={(date, periodId, allowed) => {
              if (!allowed || !date) {
                setDragOver(null)
                return
              }
              setDragOver(`${date}:${periodId}`)
            }}
            onDropCell={(date, periodId) => {
              const active = dragRef.current
              if (!active) {
                return
              }
              dragRef.current = null
              setDrag(null)
              setMoveScope("occurrence")
              setMoveTarget({
                card: active.card,
                fromDate: active.fromDate,
                fromPeriodId: active.fromPeriodId,
                targetDate: date,
                targetPeriodId: periodId,
              })
              setDragOver(null)
            }}
            onEmptyCell={openCreate}
          />
          <TimetableMobile
            periods={periods}
            days={board.days}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            onOpenCard={openCard}
            cardActions={cardActions}
            onEmptyCell={openCreate}
          />
        </>
      ) : null}

      <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
        <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Filters</SheetTitle>
            <SheetDescription>Narrow the week without leaving the timetable.</SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-3 px-4">
            <Field label="Academic year" value={yearId} onChange={setYearId} options={academicYearSelectOptions(options?.academicYears ?? [])} />
            {view === "section" ? (
              <>
                <Field label="Class" value={gradeId} onChange={(value) => { setGradeId(value); setSectionId("") }} options={(options?.grades ?? []).map((item) => ({ value: item.id, label: item.name }))} />
                <Field label="Section" value={sectionId} onChange={setSectionId} options={sectionFieldOptions} />
              </>
            ) : (
              <Field label="Teacher" value={teacherId} onChange={setTeacherId} options={(options?.teachers ?? []).map((item) => ({ value: item.id, label: item.displayName }))} />
            )}
            <Field label="Subject" value={subjectId} onChange={setSubjectId} options={(options?.subjects ?? []).map((item) => ({ value: item.id, label: item.name }))} placeholder="All" />
            <Field label="Status" value={status} onChange={setStatus} options={[{ value: "scheduled", label: "Scheduled" }, { value: "suspended", label: "Suspended" }]} placeholder="All" />
            <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search" />
          </div>
          <SheetFooter>
            <Button onClick={() => setFiltersOpen(false)}>Done</Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <Sheet open={draft !== null && moveTarget === null} onOpenChange={(open) => !open && setDraft(null)}>
        <SheetContent className="overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>{draft?.entryId ? "Edit class" : "Add class"}</SheetTitle>
            <SheetDescription>Subject, teacher, section, period, and classroom are saved as one timetable record.</SheetDescription>
          </SheetHeader>
          {draft ? (
            <div className="flex flex-col gap-3 px-4">
              <Field label="Class" value={options?.sections.find((item) => item.id === draft.sectionId)?.gradeId ?? gradeId} onChange={() => undefined} options={(options?.grades ?? []).map((item) => ({ value: item.id, label: item.name }))} />
              <Field
                label="Section"
                value={draft.sectionId}
                onChange={(value) => setDraft({ ...draft, sectionId: value, teacherId: "" })}
                options={draftSectionOptions}
              />
              <Field label="Subject" value={draft.subjectId} onChange={(value) => setDraft({ ...draft, subjectId: value, teacherId: "" })} options={(options?.subjects ?? []).map((item) => ({ value: item.id, label: `${item.name} (${item.classification})` }))} />
              <Field label="Teacher" value={draft.teacherId} onChange={(value) => setDraft({ ...draft, teacherId: value })} options={eligibleTeachers(draft.subjectId, draft.sectionId).map((item) => ({ value: item.id, label: item.displayName }))} />
              <Field label="Period" value={draft.periodId} onChange={(value) => setDraft({ ...draft, periodId: value })} options={teachingPeriods.map((item) => ({ value: item.id, label: `${item.label} (${item.startTime} - ${item.endTime})` }))} />
              <Field label="Classroom" value={draft.roomId} onChange={(value) => setDraft({ ...draft, roomId: value })} options={activeRooms.map((item) => ({ value: item.id, label: item.name }))} />
              <Field label="Schedule" value={draft.schedule} onChange={(value) => setDraft({ ...draft, schedule: value as "weekly" | "date" })} options={[{ value: "weekly", label: "Every week" }, { value: "date", label: "Only this date" }]} />
              {draft.entryId && draft.schedule === "weekly" ? (
                <Field
                  label="What should change"
                  value={editScope}
                  onChange={(value) => setEditScope(value as typeof editScope)}
                  options={[
                    { value: "occurrence", label: "Only this date" },
                    { value: "future", label: "This date and future occurrences" },
                    { value: "series", label: "Entire recurring schedule" },
                  ]}
                />
              ) : null}
              {draft.schedule === "weekly" ? (
                <Field label="Weekday" value={String(draft.dayOfWeek)} onChange={(value) => setDraft({ ...draft, dayOfWeek: Number(value) })} options={WEEKDAYS.map((label, index) => ({ value: String(index), label }))} />
              ) : (
                <Label className="flex flex-col gap-1 text-sm">
                  Date
                  <Input type="date" value={draft.date} onChange={(event) => setDraft({ ...draft, date: event.target.value })} />
                </Label>
              )}
              <Label className="flex flex-col gap-1 text-sm">
                Notes
                <Input value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} />
              </Label>
            </div>
          ) : null}
          <SheetFooter className="flex-col gap-3 sm:flex-col">
            <TimetableInlineError message={draftError} />
            <Button onClick={() => void saveDraft()} disabled={pending}>
              {pending ? "Saving..." : "Save class"}
            </Button>
            {draft?.entryId && suspendCard ? (
              <>
                <Button variant="outline" onClick={() => beginMove(suspendCard.card, suspendCard.date, draft.periodId)}>
                  Move
                </Button>
                {suspendCard.card.suspended ? (
                  <Button variant="outline" onClick={() => void restoreCard(suspendCard.card, suspendCard.date, draft.periodId)}>
                    Restore
                  </Button>
                ) : (
                  <Button variant="outline" onClick={() => setSuspendPreview("ready")}>
                    Suspend
                  </Button>
                )}
                <Button variant="destructive" onClick={() => setArchiveId(draft)}>
                  Archive
                </Button>
              </>
            ) : null}
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <Dialog
        open={moveTarget !== null}
        onOpenChange={(open) => {
          if (!open && !pending) {
            setMoveTarget(null)
            setDrag(null)
            dragRef.current = null
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Move this class</DialogTitle>
            <DialogDescription>
              {moveTarget?.card.schedule === "date"
                ? "This class exists only on one date."
                : "A weekly class can move for one date, from this date onward, or for the whole schedule."}
            </DialogDescription>
          </DialogHeader>
          {moveTarget ? (
            <div className="flex flex-col gap-3">
              {moveTarget.card.schedule === "weekly" ? (
                <Field
                  label="What should change"
                  value={moveScope}
                  onChange={(value) => setMoveScope(value as typeof moveScope)}
                  options={[
                    { value: "occurrence", label: "Only this date" },
                    { value: "future", label: "This date and future occurrences" },
                    { value: "series", label: "Entire recurring schedule" },
                  ]}
                />
              ) : null}
              <Label className="flex flex-col gap-1 text-sm">
                Destination date
                <Input
                  type="date"
                  value={moveTarget.targetDate}
                  onChange={(event) => setMoveTarget({ ...moveTarget, targetDate: event.target.value })}
                />
              </Label>
              <Field
                label="Destination period"
                value={moveTarget.targetPeriodId}
                onChange={(value) => setMoveTarget({ ...moveTarget, targetPeriodId: value })}
                options={teachingPeriods.map((item) => ({ value: item.id, label: `${item.label} (${item.startTime} - ${item.endTime})` }))}
              />
              <p className="rounded-md border bg-muted/50 p-3 text-sm">
                Move {moveTarget.card.subjectName} for {moveTarget.card.classLabel} from {formatDisplayDate(moveTarget.fromDate)} to{" "}
                {formatDisplayDate(moveTarget.targetDate)}
                {moveTarget.card.schedule === "weekly"
                  ? ` (${moveScope === "occurrence" ? "only this date" : moveScope === "future" ? "this and future dates" : "entire recurring schedule"})`
                  : ""}
                .
              </p>
            </div>
          ) : null}
          <DialogFooter className="flex-col gap-3 sm:flex-col sm:items-stretch">
            <TimetableInlineError message={moveError} />
            <Button onClick={() => void confirmMove()} disabled={pending}>
              {pending ? "Moving..." : "Move class"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Sheet open={suspendPreview === "ready"} onOpenChange={(open) => !open && setSuspendPreview("")}>
        <SheetContent side="bottom" className="max-h-[80vh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Suspend class</SheetTitle>
            <SheetDescription>Suspension keeps the class on the timetable. It does not delete it.</SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-3 px-4">
            <Field
              label="Scope"
              value={suspendScope}
              onChange={(value) => setSuspendScope(value as typeof suspendScope)}
              options={[
                { value: "occurrence", label: "This occurrence only" },
                { value: "section_period", label: "This section, this date and period" },
                { value: "teacher_period", label: "This teacher, this date and period" },
                { value: "room_period", label: "This room, this date and period" },
                { value: "school_period", label: "Every class in this period on this date" },
              ]}
            />
            <Field label="Reason" value={suspendReason} onChange={setSuspendReason} options={SUSPEND_REASONS.map((item) => ({ value: item.value, label: item.label }))} />
            <Label className="flex flex-col gap-1 text-sm">
              Description
              <Input value={suspendNote} onChange={(event) => setSuspendNote(event.target.value)} />
            </Label>
            {suspendScope === "school_period" ? (
              <p className="text-sm">This suspends every class in the selected period on this date across the school. Confirm only if that is the intended scope.</p>
            ) : null}
            <TimetableInlineError message={suspendError} />
          </div>
          <SheetFooter>
            <Button onClick={() => void confirmSuspend()} disabled={pending}>
              {pending ? "Suspending..." : "Suspend"}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <Sheet open={historyCard !== null} onOpenChange={(open) => !open && setHistoryCard(null)}>
        <SheetContent side="bottom" className="max-h-[80vh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Class history</SheetTitle>
            <SheetDescription>
              {historyCard ? `${historyCard.subjectName} · ${historyCard.classLabel}` : "Recent changes"}
            </SheetDescription>
          </SheetHeader>
          <div className="px-4 py-2">
            {historyLoading ? <p className="text-muted-foreground text-sm">Loading history...</p> : null}
            {!historyLoading && historyEvents.length === 0 ? (
              <p className="text-muted-foreground text-sm">No history recorded for this class yet.</p>
            ) : null}
            <ul className="flex flex-col gap-2 text-sm">
              {historyEvents.map((event) => (
                <li key={event.action + event.createdAt} className="rounded-md border p-2">
                  <div className="font-medium">{event.action.replaceAll(".", " · ")}</div>
                  <div className="text-muted-foreground text-xs">{formatDisplayDate(event.createdAt.slice(0, 10))}</div>
                </li>
              ))}
            </ul>
          </div>
          <SheetFooter>
            <Button variant="outline" onClick={() => setHistoryCard(null)}>
              Close
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={archiveId !== null}
        onOpenChange={(open) => !open && !pending && setArchiveId(null)}
        title="Archive this class?"
        description="The weekly class is removed from the timetable. Past audit history is kept."
        confirmLabel="Archive class"
        pending={pending}
        onConfirm={() => void confirmArchive()}
      />
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  options,
  placeholder = "Select",
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: Array<{ value: string; label: string }>
  placeholder?: string
}) {
  const [search, setSearch] = useState("")
  const shown = options.filter((option) => option.label.toLowerCase().includes(search.toLowerCase()) || option.value === value)
  return (
    <label className="flex min-w-40 flex-col gap-1 text-sm">
      <span>{label}</span>
      {options.length > 8 ? (
        <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${label.toLowerCase()}`} />
      ) : null}
      <select className="h-8 rounded-lg border bg-background px-2" value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{placeholder}</option>
        {shown.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}
