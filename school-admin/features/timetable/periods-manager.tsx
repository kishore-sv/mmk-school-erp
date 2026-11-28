"use client"

import { useEffect, useState } from "react"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { ListEmptyState } from "@/components/list-empty-state"
import { Time12Field } from "@/components/time-12-field"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { StatusBadge } from "@/components/status-badge"
import { academicYearSelectLabel } from "@/lib/academic-year-select-label"
import { api } from "@/lib/api"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { defaultTime12h } from "@/lib/time"
import type { PeriodOption, TimetableOptions } from "./types"
import { formatTimetableApiError, TimetableInlineError } from "./timetable-inline-error"

export function PeriodsManager({ onStructureChange }: { onStructureChange?: () => void }) {
  const [options, setOptions] = useState<TimetableOptions | null>(null)
  const [yearId, setYearId] = useState("")
  const [periods, setPeriods] = useState<PeriodOption[]>([])
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [bell, setBell] = useState({
    schoolStartTime: defaultTime12h(8, 0),
    teachingDurationMinutes: 45,
    shortBreakMinutes: 10,
    lunchMinutes: 40,
    teachingPeriodCount: 7,
    lunchAfterPeriod: 4,
    shortBreakAfterPeriods: "2",
  })
  const [preview, setPreview] = useState<{
    changes: string[]
    affectedEntryCount: number
    blockingEntryCount: number
    blockingMessage: string | null
  } | null>(null)
  const [archiveId, setArchiveId] = useState<string | null>(null)
  const [bellError, setBellError] = useState<string | null>(null)
  const [addPeriodError, setAddPeriodError] = useState<string | null>(null)
  const [periodListError, setPeriodListError] = useState<string | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  const [addForm, setAddForm] = useState({
    label: "",
    startTime: defaultTime12h(9, 0),
    endTime: defaultTime12h(9, 45),
    periodType: "teaching" as "teaching" | "short_break" | "lunch",
  })

  async function loadOptions() {
    const result = await api<TimetableOptions>(`/timetable/options${yearId ? `?academicYearId=${yearId}` : ""}`)
    setOptions(result)
    if (!yearId && result.academicYearId) {
      setYearId(result.academicYearId)
    }
    return result
  }

  async function loadPeriods(activeYear: string) {
    const result = await api<{ periods: PeriodOption[] }>(`/timetable/periods?academicYearId=${activeYear}`)
    setPeriods(result.periods)
  }

  useEffect(() => {
    setLoading(true)
    void loadOptions()
      .then((result) => {
        const y = yearId || result.academicYearId
        if (y) {
          return loadPeriods(y)
        }
        return undefined
      })
      .catch((caught) => notifyApiFailure(caught, "Periods could not be loaded"))
      .finally(() => setLoading(false))
  }, [yearId])

  useEffect(() => {
    const saved = options?.bellSchedule
    if (saved) {
      const shortBreaks = saved.shortBreakAfterPeriods.filter((period) => period !== saved.lunchAfterPeriod)
      setBell({
        schoolStartTime: saved.schoolStartTime,
        teachingDurationMinutes: saved.teachingDurationMinutes,
        shortBreakMinutes: saved.shortBreakMinutes,
        lunchMinutes: saved.lunchMinutes,
        teachingPeriodCount: saved.teachingPeriodCount,
        lunchAfterPeriod: saved.lunchAfterPeriod,
        shortBreakAfterPeriods: shortBreaks.join(","),
      })
    }
  }, [options?.bellSchedule])

  useEffect(() => {
    setBellError(null)
  }, [bell])

  async function previewBell() {
    if (!yearId) {
      return
    }
    setPending(true)
    setBellError(null)
    try {
      const result = await api<{
        changes: string[]
        affectedEntryCount: number
        blockingEntryCount: number
        blockingMessage: string | null
      }>("/timetable/bell-schedule/preview", {
        method: "POST",
        body: JSON.stringify({
          academicYearId: yearId,
          ...bell,
          shortBreakAfterPeriods: bell.shortBreakAfterPeriods
            .split(",")
            .map((value) => Number(value.trim()))
            .filter((value) => Number.isFinite(value) && value > 0),
        }),
      })
      setPreview(result)
    } catch (caught) {
      setBellError(formatTimetableApiError(caught))
    } finally {
      setPending(false)
    }
  }

  async function applyBell(confirm = false) {
    if (!yearId) {
      return
    }
    setPending(true)
    setBellError(null)
    try {
      const result = await api<{ applied: boolean }>("/timetable/bell-schedule/apply", {
        method: "POST",
        body: JSON.stringify({
          academicYearId: yearId,
          ...bell,
          shortBreakAfterPeriods: bell.shortBreakAfterPeriods
            .split(",")
            .map((value) => Number(value.trim()))
            .filter((value) => Number.isFinite(value) && value > 0),
          confirm,
        }),
      })
      if (result.applied) {
        notifySuccess("Bell schedule updated")
        setPreview(null)
        await loadOptions()
        await loadPeriods(yearId)
        onStructureChange?.()
      } else {
        notifySuccess("Review the impact", "Confirm when you are ready to apply the bell schedule.")
      }
    } catch (caught) {
      setBellError(formatTimetableApiError(caught))
    } finally {
      setPending(false)
    }
  }

  async function addPeriod(event: React.FormEvent) {
    event.preventDefault()
    if (!yearId) {
      return
    }
    setPending(true)
    setAddPeriodError(null)
    try {
      await api("/timetable/periods", {
        method: "POST",
        body: JSON.stringify({ academicYearId: yearId, ...addForm }),
      })
      notifySuccess("Period added")
      setAddOpen(false)
      setAddForm({
        label: "",
        startTime: defaultTime12h(9, 0),
        endTime: defaultTime12h(9, 45),
        periodType: "teaching",
      })
      await loadPeriods(yearId)
      onStructureChange?.()
    } catch (caught) {
      setAddPeriodError(formatTimetableApiError(caught))
    } finally {
      setPending(false)
    }
  }

  async function toggleSuspend(period: PeriodOption) {
    setPending(true)
    setPeriodListError(null)
    try {
      await api(`/timetable/periods/${period.id}/${period.status === "suspended" ? "restore" : "suspend"}`, {
        method: "POST",
      })
      notifySuccess(period.status === "suspended" ? "Period restored" : "Period suspended")
      await loadPeriods(yearId)
      onStructureChange?.()
    } catch (caught) {
      setPeriodListError(formatTimetableApiError(caught))
    } finally {
      setPending(false)
    }
  }

  async function confirmArchive() {
    if (!archiveId) {
      return
    }
    setPending(true)
    setPeriodListError(null)
    try {
      await api(`/timetable/periods/${archiveId}/archive`, { method: "POST" })
      notifySuccess("Period archived")
      setArchiveId(null)
      await loadPeriods(yearId)
      onStructureChange?.()
    } catch (caught) {
      setPeriodListError(formatTimetableApiError(caught))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Academic year</CardTitle>
        </CardHeader>
        <CardContent>
          <select
            className="h-8 w-full max-w-sm rounded-lg border bg-background px-2 text-sm"
            value={yearId}
            onChange={(event) => setYearId(event.target.value)}
          >
            {(options?.academicYears ?? []).map((year) => (
              <option key={year.id} value={year.id}>
                {academicYearSelectLabel(year)}
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Bell schedule</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Time12Field id="bell-school-start" label="School start" value={bell.schoolStartTime} onChange={(value) => setBell({ ...bell, schoolStartTime: value })} />
            <Label className="flex flex-col gap-1 text-sm">
              Teaching periods
              <Input
                type="number"
                min={1}
                max={12}
                value={bell.teachingPeriodCount}
                onChange={(event) => setBell({ ...bell, teachingPeriodCount: Number(event.target.value) })}
              />
            </Label>
            <Label className="flex flex-col gap-1 text-sm">
              Period duration (minutes)
              <Input
                type="number"
                min={5}
                value={bell.teachingDurationMinutes}
                onChange={(event) => setBell({ ...bell, teachingDurationMinutes: Number(event.target.value) })}
              />
            </Label>
            <Label className="flex flex-col gap-1 text-sm">
              Short break (minutes)
              <Input
                type="number"
                min={0}
                value={bell.shortBreakMinutes}
                onChange={(event) => setBell({ ...bell, shortBreakMinutes: Number(event.target.value) })}
              />
            </Label>
            <Label className="flex flex-col gap-1 text-sm">
              Lunch (minutes)
              <Input
                type="number"
                min={0}
                value={bell.lunchMinutes}
                onChange={(event) => setBell({ ...bell, lunchMinutes: Number(event.target.value) })}
              />
            </Label>
            <Label className="flex flex-col gap-1 text-sm">
              Lunch after period
              <Input
                type="number"
                min={1}
                value={bell.lunchAfterPeriod}
                onChange={(event) => setBell({ ...bell, lunchAfterPeriod: Number(event.target.value) })}
              />
            </Label>
            <Label className="flex flex-col gap-1 text-sm sm:col-span-2">
              Short breaks after periods (comma-separated)
              <Input value={bell.shortBreakAfterPeriods} onChange={(event) => setBell({ ...bell, shortBreakAfterPeriods: event.target.value })} />
            </Label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => void previewBell()} disabled={pending}>
              Preview
            </Button>
            <Button type="button" onClick={() => void applyBell(Boolean(preview))} disabled={pending}>
              Apply bell schedule
            </Button>
          </div>
          <TimetableInlineError message={bellError} />
          {preview ? (
            <BellPreviewPanel preview={preview} onConfirm={() => void applyBell(true)} pending={pending} />
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-base">Period list</CardTitle>
          <Button size="sm" onClick={() => setAddOpen(true)}>
            Add period
          </Button>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <TimetableInlineError message={periodListError} />
          {loading ? <p className="text-muted-foreground text-sm">Loading periods...</p> : null}
          {!loading && periods.length === 0 ? (
            <ListEmptyState
              size="md"
              title="No periods yet"
              description="Apply the bell schedule above or add periods manually to build the school day."
              illustrationSrc="/illustrations/list_empty_dark.svg"
            />
          ) : null}
          {!loading && periods.length > 0 ? (
          <ul className="divide-y rounded-lg border">
            {periods.map((period) => (
              <li key={period.id} className="flex flex-col gap-2 p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium">
                    {period.label}{" "}
                    <span className="text-muted-foreground font-normal">
                      ({period.startTime} – {period.endTime})
                    </span>
                  </p>
                  <p className="text-muted-foreground text-xs capitalize">
                    {period.periodType.replace("_", " ")}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge value={period.status} />
                  {period.periodType === "teaching" ? (
                    <>
                      <Button size="sm" variant="outline" onClick={() => void toggleSuspend(period)} disabled={pending}>
                        {period.status === "suspended" ? "Restore" : "Suspend"}
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => setArchiveId(period.id)} disabled={pending}>
                        Archive
                      </Button>
                    </>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
          ) : null}
        </CardContent>
      </Card>

      {addOpen ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Add period</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <TimetableInlineError message={addPeriodError} />
            <form className="flex flex-col gap-3" onSubmit={addPeriod}>
              <Label className="flex flex-col gap-1 text-sm">
                Label
                <Input value={addForm.label} onChange={(event) => setAddForm({ ...addForm, label: event.target.value })} required />
              </Label>
              <select
                className="h-8 rounded-lg border bg-background px-2 text-sm"
                value={addForm.periodType}
                onChange={(event) =>
                  setAddForm({ ...addForm, periodType: event.target.value as typeof addForm.periodType })
                }
              >
                <option value="teaching">Teaching</option>
                <option value="short_break">Short break</option>
                <option value="lunch">Lunch</option>
              </select>
              <Time12Field id="period-add-start" label="Start" value={addForm.startTime} onChange={(value) => setAddForm({ ...addForm, startTime: value })} />
              <Time12Field id="period-add-end" label="End" value={addForm.endTime} onChange={(value) => setAddForm({ ...addForm, endTime: value })} />
              <div className="flex gap-2">
                <Button type="submit" disabled={pending}>
                  Save period
                </Button>
                <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <ConfirmDialog
        open={archiveId !== null}
        onOpenChange={(open) => !open && !pending && setArchiveId(null)}
        title="Archive period?"
        description="Classes must be moved away before a teaching period can be archived."
        confirmLabel="Archive period"
        pending={pending}
        onConfirm={() => void confirmArchive()}
      />
    </div>
  )
}

function BellPreviewPanel({
  preview,
  onConfirm,
  pending,
}: {
  preview: { changes: string[]; affectedEntryCount: number; blockingEntryCount: number; blockingMessage: string | null }
  onConfirm: () => void
  pending: boolean
}) {
  return (
    <div className="rounded-lg border bg-muted/30 p-4 text-sm">
      {preview.blockingMessage ? <p className="text-destructive mb-2">{preview.blockingMessage}</p> : null}
      {preview.affectedEntryCount > 0 ? (
        <p className="mb-2">{preview.affectedEntryCount} classes may be affected by time changes.</p>
      ) : null}
      <ul className="mb-3 list-disc pl-5">
        {preview.changes.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {preview.blockingEntryCount === 0 && preview.affectedEntryCount > 0 ? (
        <Button size="sm" onClick={onConfirm} disabled={pending}>
          Confirm and apply
        </Button>
      ) : null}
    </div>
  )
}
