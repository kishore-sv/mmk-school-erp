"use client"

import { useCallback, useEffect, useState } from "react"

import { ListEmptyState } from "@/components/list-empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Time12Field } from "@/components/time-12-field"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { api } from "@/lib/api"
import { formatDisplayDateTime } from "@/lib/format-display-date"
import { notifyApiFailure, notifyError, notifySuccess } from "@/lib/notify"
import { TIME_12H_HINT, combineSchoolDateAndTime, defaultTime12h, splitSchoolDateTime } from "@/lib/time"

import { AcademicScopeFilters } from "./academic-scope-filters"
import { useAcademicScope } from "./use-academic-scope"

type ExaminationItem = {
  id: string
  structureName: string
  academicYearName: string
  gradeName: string
  sectionName: string
  marksEntryOpensAt: string | null
  marksEntryClosesAt: string | null
  subjectCount: number
  status: string
}

type StructureEntry = { id: string; name: string }

const emptyMarksWindowForm = {
  structureEntryId: "",
  marksOpenDate: "",
  marksOpenTime: defaultTime12h(9, 0),
  marksCloseDate: "",
  marksCloseTime: defaultTime12h(17, 0),
}

export function ExaminationsTab() {
  const scope = useAcademicScope()
  const [items, setItems] = useState<ExaminationItem[]>([])
  const [structureEntries, setStructureEntries] = useState<StructureEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [form, setForm] = useState(emptyMarksWindowForm)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ page: "1", pageSize: "50" })
      if (scope.academicYearId) {
        params.set("academicYearId", scope.academicYearId)
      }
      if (scope.gradeId) {
        params.set("gradeId", scope.gradeId)
      }
      if (scope.sectionId) {
        params.set("sectionId", scope.sectionId)
      }
      const res = await api<{ items: ExaminationItem[] }>(`/examination/instances?${params.toString()}`)
      setItems(res.items)
    } catch (error) {
      notifyApiFailure(error, "Examinations could not be loaded.")
    } finally {
      setLoading(false)
    }
  }, [scope.academicYearId, scope.gradeId, scope.sectionId])

  const loadStructureEntries = useCallback(async () => {
    if (!scope.academicYearId || !scope.gradeId || !scope.sectionId) {
      setStructureEntries([])
      return
    }
    try {
      const res = await api<{ entries: StructureEntry[] }>(
        `/examination/structure-entries?academicYearId=${scope.academicYearId}&gradeId=${scope.gradeId}&sectionId=${scope.sectionId}`,
      )
      setStructureEntries(res.entries)
    } catch {
      setStructureEntries([])
    }
  }, [scope.academicYearId, scope.gradeId, scope.sectionId])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    void loadStructureEntries()
  }, [loadStructureEntries])

  function openCreateSheet() {
    setForm({ ...emptyMarksWindowForm })
    setOpen(true)
  }

  function openEditSheet(item: ExaminationItem) {
    const opens = splitSchoolDateTime(item.marksEntryOpensAt)
    const closes = splitSchoolDateTime(item.marksEntryClosesAt)
    setEditingId(item.id)
    setForm({
      structureEntryId: "",
      marksOpenDate: opens.date,
      marksOpenTime: opens.time || defaultTime12h(9, 0),
      marksCloseDate: closes.date,
      marksCloseTime: closes.time || defaultTime12h(17, 0),
    })
    setEditOpen(true)
  }

  function resolveMarksWindow(formState: typeof emptyMarksWindowForm):
    | { ok: true; marksEntryOpensAt?: string; marksEntryClosesAt?: string }
    | { ok: false } {
    const hasOpen = Boolean(formState.marksOpenDate.trim() || formState.marksOpenTime.trim())
    const hasClose = Boolean(formState.marksCloseDate.trim() || formState.marksCloseTime.trim())
    if (hasOpen !== hasClose) {
      notifyError("Incomplete marks window", "Set both opening and closing date and time, or leave all four fields empty.")
      return { ok: false }
    }
    if (!hasOpen && !hasClose) {
      return { ok: true, marksEntryOpensAt: undefined, marksEntryClosesAt: undefined }
    }
    const opens = combineSchoolDateAndTime(formState.marksOpenDate, formState.marksOpenTime)
    const closes = combineSchoolDateAndTime(formState.marksCloseDate, formState.marksCloseTime)
    if (!opens || !closes) {
      notifyError("Invalid marks window", "Check the marks entry dates and times.")
      return { ok: false }
    }
    if (new Date(opens) >= new Date(closes)) {
      notifyError("Invalid marks window", "Closing must be after opening.")
      return { ok: false }
    }
    return { ok: true, marksEntryOpensAt: opens, marksEntryClosesAt: closes }
  }

  async function createExamination(event: React.FormEvent) {
    event.preventDefault()
    if (!scope.academicYearId || !scope.gradeId || !scope.sectionId || !form.structureEntryId) {
      return
    }

    const window = resolveMarksWindow(form)
    if (!window.ok) {
      return
    }

    setPending(true)
    try {
      await api("/examination/instances", {
        method: "POST",
        body: JSON.stringify({
          academicYearId: scope.academicYearId,
          gradeId: scope.gradeId,
          sectionId: scope.sectionId,
          structureEntryId: form.structureEntryId,
          marksEntryOpensAt: window.marksEntryOpensAt,
          marksEntryClosesAt: window.marksEntryClosesAt,
        }),
      })
      notifySuccess("Examination created.")
      setOpen(false)
      await load()
    } catch (error) {
      notifyApiFailure(error, "Examination could not be created.")
    } finally {
      setPending(false)
    }
  }

  async function updateExamination(event: React.FormEvent) {
    event.preventDefault()
    if (!editingId) {
      return
    }
    const window = resolveMarksWindow(form)
    if (!window.ok) {
      return
    }

    setPending(true)
    try {
      await api(`/examination/instances/${editingId}`, {
        method: "PATCH",
        body: JSON.stringify({
          marksEntryOpensAt: window.marksEntryOpensAt ?? null,
          marksEntryClosesAt: window.marksEntryClosesAt ?? null,
        }),
      })
      notifySuccess("Examination updated.")
      setEditOpen(false)
      setEditingId(null)
      await load()
    } catch (error) {
      notifyApiFailure(error, "Examination could not be updated.")
    } finally {
      setPending(false)
    }
  }

  function canOpenMarksEntry(status: string) {
    return ["draft", "scheduled", "ongoing", "marks_entry_closed"].includes(status)
  }

  function canEditExamination(status: string) {
    return !["published", "completed", "archived"].includes(status)
  }

  async function openMarksEntry(examinationId: string) {
    try {
      await api(`/examination/instances/${examinationId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "marks_entry_open" }),
      })
      notifySuccess("Marks entry opened.")
      await load()
    } catch (error) {
      notifyApiFailure(error, "Marks entry could not be opened.")
    }
  }

  return (
    <div className="space-y-4">
      <AcademicScopeFilters
        years={scope.years}
        grades={scope.grades}
        sections={scope.sections}
        academicYearId={scope.academicYearId}
        gradeId={scope.gradeId}
        sectionId={scope.sectionId}
        onAcademicYearChange={scope.setAcademicYearId}
        onGradeChange={scope.setGradeId}
        onSectionChange={scope.setSectionId}
      />
      <Button type="button" disabled={!scope.sectionId} onClick={openCreateSheet}>
        Add examination
      </Button>
      {loading ? (
        <p className="text-muted-foreground text-sm">Loading examinations...</p>
      ) : items.length === 0 ? (
        <ListEmptyState
          size="md"
          title="No examinations"
          description="Create an examination instance from a configured structure."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Examination</TableHead>
                  <TableHead>Academic year</TableHead>
                  <TableHead>Class / Section</TableHead>
                  <TableHead>Marks entry window</TableHead>
                  <TableHead>Subjects</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>{item.structureName}</TableCell>
                    <TableCell>{item.academicYearName}</TableCell>
                    <TableCell>
                      {item.gradeName} / {item.sectionName}
                    </TableCell>
                    <TableCell className="text-sm">
                      {item.marksEntryOpensAt && item.marksEntryClosesAt
                        ? `${formatDisplayDateTime(item.marksEntryOpensAt)} – ${formatDisplayDateTime(item.marksEntryClosesAt)}`
                        : "—"}
                    </TableCell>
                    <TableCell>{item.subjectCount}</TableCell>
                    <TableCell>
                      <StatusBadge value={item.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        {canEditExamination(item.status) ? (
                          <Button type="button" size="sm" variant="outline" onClick={() => openEditSheet(item)}>
                            Edit
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void openMarksEntry(item.id)}
                          disabled={!canOpenMarksEntry(item.status)}
                        >
                          {item.status === "marks_entry_open" ? "Marks entry open" : "Open marks entry"}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-md">
          <SheetHeader className="border-b px-6 py-4 pr-12">
            <SheetTitle>Create examination</SheetTitle>
            <SheetDescription>Schedule a structure entry for this class and section.</SheetDescription>
          </SheetHeader>
          <form className="space-y-5 px-6 py-6" onSubmit={createExamination}>
            <div className="space-y-1">
              <Label htmlFor="exam-structure">Structure</Label>
              <select
                id="exam-structure"
                className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                value={form.structureEntryId}
                onChange={(event) => setForm((value) => ({ ...value, structureEntryId: event.target.value }))}
              >
                <option value="">Choose examination</option>
                {structureEntries.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.name}
                  </option>
                ))}
              </select>
            </div>

            <fieldset className="space-y-3">
              <legend className="text-sm font-medium">Marks entry opens</legend>
              <div className="space-y-1">
                <Label htmlFor="marks-open-date">Date</Label>
                <Input
                  id="marks-open-date"
                  type="date"
                  value={form.marksOpenDate}
                  onChange={(event) => setForm((value) => ({ ...value, marksOpenDate: event.target.value }))}
                />
              </div>
              <Time12Field
                id="marks-open-time"
                label="Time"
                value={form.marksOpenTime}
                onChange={(marksOpenTime) => setForm((value) => ({ ...value, marksOpenTime }))}
              />
            </fieldset>

            <fieldset className="space-y-3">
              <legend className="text-sm font-medium">Marks entry closes</legend>
              <div className="space-y-1">
                <Label htmlFor="marks-close-date">Date</Label>
                <Input
                  id="marks-close-date"
                  type="date"
                  value={form.marksCloseDate}
                  onChange={(event) => setForm((value) => ({ ...value, marksCloseDate: event.target.value }))}
                />
              </div>
              <Time12Field
                id="marks-close-time"
                label="Time"
                value={form.marksCloseTime}
                onChange={(marksCloseTime) => setForm((value) => ({ ...value, marksCloseTime }))}
              />
              <p className="text-muted-foreground text-xs">{TIME_12H_HINT}</p>
            </fieldset>

            <Button type="submit" disabled={pending}>
              Create
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      <Sheet
        open={editOpen}
        onOpenChange={(value) => {
          setEditOpen(value)
          if (!value) {
            setEditingId(null)
          }
        }}
      >
        <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-md">
          <SheetHeader className="border-b px-6 py-4 pr-12">
            <SheetTitle>Edit examination</SheetTitle>
            <SheetDescription>Update the marks entry window for this examination.</SheetDescription>
          </SheetHeader>
          <form className="space-y-5 px-6 py-6" onSubmit={updateExamination}>
            <fieldset className="space-y-3">
              <legend className="text-sm font-medium">Marks entry opens</legend>
              <div className="space-y-1">
                <Label htmlFor="edit-marks-open-date">Date</Label>
                <Input
                  id="edit-marks-open-date"
                  type="date"
                  value={form.marksOpenDate}
                  onChange={(event) => setForm((value) => ({ ...value, marksOpenDate: event.target.value }))}
                />
              </div>
              <Time12Field
                id="edit-marks-open-time"
                label="Time"
                value={form.marksOpenTime}
                onChange={(marksOpenTime) => setForm((value) => ({ ...value, marksOpenTime }))}
              />
            </fieldset>

            <fieldset className="space-y-3">
              <legend className="text-sm font-medium">Marks entry closes</legend>
              <div className="space-y-1">
                <Label htmlFor="edit-marks-close-date">Date</Label>
                <Input
                  id="edit-marks-close-date"
                  type="date"
                  value={form.marksCloseDate}
                  onChange={(event) => setForm((value) => ({ ...value, marksCloseDate: event.target.value }))}
                />
              </div>
              <Time12Field
                id="edit-marks-close-time"
                label="Time"
                value={form.marksCloseTime}
                onChange={(marksCloseTime) => setForm((value) => ({ ...value, marksCloseTime }))}
              />
              <p className="text-muted-foreground text-xs">{TIME_12H_HINT}</p>
            </fieldset>

            <Button type="submit" disabled={pending}>
              Save changes
            </Button>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  )
}