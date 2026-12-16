"use client"

import { useCallback, useEffect, useState } from "react"

import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { api } from "@/lib/api"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"

import { AcademicScopeFilters } from "./academic-scope-filters"
import { useAcademicScope } from "./use-academic-scope"

type ExaminationOption = { id: string; structureName: string }

type TimetableRow = {
  subjectId: string
  subjectName: string
  examDate: string | null
  examStartTime: string | null
  examEndTime: string | null
  roomName: string | null
  scheduleInstructions: string | null
  durationLabel: string | null
}

type TimetableResponse = {
  meta: {
    status: string
    generalInstructions: string | null
    publishedVersionNumber: number | null
    lastPublishedAt: string | null
  }
  rows: TimetableRow[]
  validation: {
    errors: Array<{ message: string }>
    warnings: Array<{ message: string }>
  }
}

export function ExamTimetableTab() {
  const scope = useAcademicScope()
  const [examinations, setExaminations] = useState<ExaminationOption[]>([])
  const [examinationId, setExaminationId] = useState("")
  const [timetable, setTimetable] = useState<TimetableResponse | null>(null)
  const [draftRows, setDraftRows] = useState<TimetableRow[]>([])
  const [generalInstructions, setGeneralInstructions] = useState("")
  const [pending, setPending] = useState(false)

  const loadExaminations = useCallback(async () => {
    if (!scope.scopeReady) {
      setExaminations([])
      setExaminationId("")
      return
    }
    try {
      const params = new URLSearchParams({ page: "1", pageSize: "100" })
      params.set("academicYearId", scope.academicYearId)
      params.set("gradeId", scope.gradeId)
      params.set("sectionId", scope.sectionId)
      const res = await api<{ items: ExaminationOption[] }>(`/examination/instances?${params.toString()}`)
      setExaminations(res.items)
      setExaminationId((current) => current || res.items[0]?.id || "")
    } catch (error) {
      notifyApiFailure(error, "Examinations could not be loaded.")
    }
  }, [scope.academicYearId, scope.gradeId, scope.scopeReady, scope.sectionId])

  const loadTimetable = useCallback(async () => {
    if (!examinationId) {
      setTimetable(null)
      setDraftRows([])
      return
    }
    try {
      const res = await api<TimetableResponse>(`/examination/timetable?examinationId=${examinationId}`)
      setTimetable(res)
      setDraftRows(res.rows)
      setGeneralInstructions(res.meta.generalInstructions ?? "")
    } catch (error) {
      notifyApiFailure(error, "Timetable could not be loaded.")
      setTimetable(null)
    }
  }, [examinationId])

  useEffect(() => {
    void loadExaminations()
  }, [loadExaminations])

  useEffect(() => {
    void loadTimetable()
  }, [loadTimetable])

  function updateRow(subjectId: string, patch: Partial<TimetableRow>) {
    setDraftRows((rows) => rows.map((row) => (row.subjectId === subjectId ? { ...row, ...patch } : row)))
  }

  async function saveDraft() {
    if (!examinationId) {
      return
    }
    setPending(true)
    try {
      const res = await api<TimetableResponse>(`/examination/instances/${examinationId}/timetable/draft`, {
        method: "PUT",
        body: JSON.stringify({
          generalInstructions,
          subjects: draftRows.map((row) => ({
            subjectId: row.subjectId,
            examDate: row.examDate || undefined,
            examStartTime: row.examStartTime || undefined,
            examEndTime: row.examEndTime || undefined,
            roomName: row.roomName || undefined,
            scheduleInstructions: row.scheduleInstructions || undefined,
          })),
        }),
      })
      setTimetable(res)
      setDraftRows(res.rows)
      notifySuccess("Timetable draft saved.")
    } catch (error) {
      notifyApiFailure(error, "Timetable could not be saved.")
    } finally {
      setPending(false)
    }
  }

  async function publish() {
    if (!examinationId) {
      return
    }
    setPending(true)
    try {
      const saved = await api<TimetableResponse>(`/examination/instances/${examinationId}/timetable/draft`, {
        method: "PUT",
        body: JSON.stringify({
          generalInstructions,
          subjects: draftRows.map((row) => ({
            subjectId: row.subjectId,
            examDate: row.examDate || undefined,
            examStartTime: row.examStartTime || undefined,
            examEndTime: row.examEndTime || undefined,
            roomName: row.roomName || undefined,
            scheduleInstructions: row.scheduleInstructions || undefined,
          })),
        }),
      })
      setTimetable(saved)
      const res = await api<TimetableResponse>(`/examination/instances/${examinationId}/timetable/publish`, {
        method: "POST",
        body: "{}",
      })
      setTimetable(res)
      setDraftRows(res.rows)
      notifySuccess("Timetable published.")
    } catch (error) {
      notifyApiFailure(error, "Timetable could not be published.")
    } finally {
      setPending(false)
    }
  }

  async function downloadPdf() {
    if (!examinationId) {
      return
    }
    try {
      const response = await fetch(
        `/api/v1/school/examination/timetable/pdf?examinationId=${encodeURIComponent(examinationId)}`,
        { credentials: "include" },
      )
      if (!response.ok) {
        throw new Error("Download failed")
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = "exam-timetable.pdf"
      anchor.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      notifyApiFailure(error, "PDF could not be downloaded.")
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
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label>Examination</Label>
          <select
            className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
            value={examinationId}
            onChange={(event) => setExaminationId(event.target.value)}
            disabled={!scope.scopeReady}
          >
            <option value="">Choose examination</option>
            {examinations.map((exam) => (
              <option key={exam.id} value={exam.id}>
                {exam.structureName}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-end gap-2">
          {timetable ? <StatusBadge value={timetable.meta.status} /> : null}
          {timetable?.meta.publishedVersionNumber ? (
            <span className="text-muted-foreground text-xs">Version {timetable.meta.publishedVersionNumber}</span>
          ) : null}
        </div>
      </div>

      {timetable?.validation.warnings.length ? (
        <Card className="border-amber-500/40 bg-amber-500/5">
          <CardContent className="space-y-1 pt-4 text-sm text-amber-900 dark:text-amber-200">
            <p className="font-medium">Schedule warnings</p>
            <ul className="list-disc pl-5">
              {timetable.validation.warnings.map((warning) => (
                <li key={warning.message}>{warning.message}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      {examinationId && draftRows.length > 0 ? (
        <>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Subject</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Start</TableHead>
                  <TableHead>End</TableHead>
                  <TableHead>Room</TableHead>
                  <TableHead>Instructions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {draftRows.map((row) => (
                  <TableRow key={row.subjectId}>
                    <TableCell className="font-medium">{row.subjectName}</TableCell>
                    <TableCell>
                      <Input
                        type="date"
                        className="h-8 min-w-[9rem]"
                        value={row.examDate ?? ""}
                        onChange={(event) => updateRow(row.subjectId, { examDate: event.target.value || null })}
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="time"
                        className="h-8 w-[7rem]"
                        value={row.examStartTime ?? ""}
                        onChange={(event) => updateRow(row.subjectId, { examStartTime: event.target.value || null })}
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="time"
                        className="h-8 w-[7rem]"
                        value={row.examEndTime ?? ""}
                        onChange={(event) => updateRow(row.subjectId, { examEndTime: event.target.value || null })}
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        className="h-8 min-w-[6rem]"
                        value={row.roomName ?? ""}
                        onChange={(event) => updateRow(row.subjectId, { roomName: event.target.value || null })}
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        className="h-8 min-w-[10rem]"
                        value={row.scheduleInstructions ?? ""}
                        onChange={(event) =>
                          updateRow(row.subjectId, { scheduleInstructions: event.target.value || null })
                        }
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="space-y-1">
            <Label>General instructions (optional)</Label>
            <Textarea
              rows={3}
              value={generalInstructions}
              onChange={(event) => setGeneralInstructions(event.target.value)}
              placeholder="Instructions shown on the timetable and hall ticket PDFs."
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" disabled={pending} onClick={() => void saveDraft()}>
              Save draft
            </Button>
            <Button type="button" disabled={pending} onClick={() => void publish()}>
              Publish timetable
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={timetable?.meta.status !== "published"}
              onClick={() => void downloadPdf()}
            >
              Download PDF
            </Button>
          </div>
        </>
      ) : (
        <p className="text-muted-foreground text-sm">
          {examinationId ? "This examination has no subjects configured yet." : "Select class, section, and examination."}
        </p>
      )}
    </div>
  )
}