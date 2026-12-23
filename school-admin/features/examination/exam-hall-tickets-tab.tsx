"use client"

import { IconLoader2, IconPencil } from "@tabler/icons-react"
import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"

import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import Link from "next/link"

import { api } from "@/lib/api"
import { notifyApiFailure, notifyError, notifySuccess } from "@/lib/notify"

import { AcademicScopeFilters } from "./academic-scope-filters"
import { HallTicketInstructionsDialog } from "./hall-ticket-instructions-dialog"
import { useAcademicScope } from "./use-academic-scope"

type ExaminationOption = { id: string; structureName: string }

type PdfSettings = {
  showLogo: boolean
  showStudentPhoto: boolean
  showAddress: boolean
  showContactDetails: boolean
  showSignatureArea: boolean
  showSealArea: boolean
  showSubjectCode: boolean
  showExaminationInstructions: boolean
  hallTicketInstructions: string[] | null
}

type EligibleStudent = {
  enrollmentId: string
  rollNumber: string
  displayName: string
}

type HallTicketState = {
  timetablePublished: boolean
  timetableVersionNumber: number | null
  eligibleStudentCount: number
  eligibleStudents: EligibleStudent[]
  pdfSettings: PdfSettings
  timetableGeneralInstructions: string | null
  systemDefaultHallTicketInstructions: string[]
  batch: {
    id: string
    status: string
    studentCount: number
    generatedCount: number
    failedCount: number
    publishedAt: string | null
  } | null
}

function formatHallTicketBatchStatus(status: string): string {
  if (status === "ready") {
    return "Generated"
  }
  if (status === "generating") {
    return "Generating"
  }
  if (status === "published") {
    return "Published"
  }
  if (status === "pending") {
    return "Incomplete"
  }
  return status
}

const settingToggles: Array<{ key: keyof Omit<PdfSettings, "hallTicketInstructions">; label: string }> = [
  { key: "showLogo", label: "Show school logo" },
  { key: "showStudentPhoto", label: "Show student photo" },
  { key: "showAddress", label: "Show school address" },
  { key: "showContactDetails", label: "Show contact details" },
  { key: "showSignatureArea", label: "Show principal signature" },
  { key: "showSealArea", label: "Show school seal" },
  { key: "showSubjectCode", label: "Show subject code" },
  { key: "showExaminationInstructions", label: "Show examination instructions" },
]

function hallTicketInstructionsForEditor(settings: PdfSettings, state: HallTicketState): string[] {
  if (settings.hallTicketInstructions !== null) {
    return [...settings.hallTicketInstructions]
  }
  const fromTimetable = state.timetableGeneralInstructions?.trim()
  if (fromTimetable) {
    return fromTimetable
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean)
  }
  return [...state.systemDefaultHallTicketInstructions]
}

async function downloadBlob(path: string, filename: string) {
  const response = await fetch(`/api/v1/school${path}`, { credentials: "include" })
  if (!response.ok) {
    throw new Error("Download failed")
  }
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

export function ExamHallTicketsTab() {
  const scope = useAcademicScope()
  const [examinations, setExaminations] = useState<ExaminationOption[]>([])
  const [examinationId, setExaminationId] = useState("")
  const [state, setState] = useState<HallTicketState | null>(null)
  const [settings, setSettings] = useState<PdfSettings | null>(null)
  const [students, setStudents] = useState<Array<{ enrollmentId: string; rollNumber: string; displayName: string }>>([])
  const [selectedEnrollmentIds, setSelectedEnrollmentIds] = useState<Set<string>>(new Set())
  const [busyAction, setBusyAction] = useState<
    null | "generate" | "publish" | "saveSettings" | "saveInstructions" | "downloadZip"
  >(null)
  const [instructionsDialogOpen, setInstructionsDialogOpen] = useState(false)

  const allSelected = students.length > 0 && selectedEnrollmentIds.size === students.length
  const someSelected = selectedEnrollmentIds.size > 0 && !allSelected
  const batchStatus = state?.batch?.status
  const isGenerating = batchStatus === "generating" || busyAction === "generate"
  const isGenerated = batchStatus === "ready"
  const isPublished = batchStatus === "published"
  const canPublish = isGenerated
  const canDownloadZip =
    Boolean(state?.batch) &&
    (batchStatus === "ready" || batchStatus === "published") &&
    (state?.batch?.generatedCount ?? 0) > 0
  const isPublishing = busyAction === "publish"
  const isBusy = busyAction !== null
  const controlsLocked = isBusy || isGenerating || isPublishing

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

  const applyState = useCallback((res: HallTicketState, options?: { preserveSelection?: boolean }) => {
    setState(res)
    setSettings(res.pdfSettings)
    const eligible = res.eligibleStudents ?? []
    setStudents(eligible)
    if (!options?.preserveSelection) {
      setSelectedEnrollmentIds(new Set(eligible.map((row) => row.enrollmentId)))
    }
  }, [])

  const loadState = useCallback(async (options?: { preserveSelection?: boolean }) => {
    if (!examinationId) {
      setState(null)
      setStudents([])
      setSelectedEnrollmentIds(new Set())
      return
    }
    try {
      const res = await api<HallTicketState>(`/examination/hall-tickets?examinationId=${examinationId}`)
      applyState(res, options)
    } catch (error) {
      notifyApiFailure(error, "Hall ticket status could not be loaded.")
    }
  }, [applyState, examinationId])

  useEffect(() => {
    void loadExaminations()
  }, [loadExaminations])

  useEffect(() => {
    if (!scope.scopeReady) {
      setStudents([])
      setSelectedEnrollmentIds(new Set())
    }
  }, [scope.scopeReady])

  useEffect(() => {
    void loadState()
  }, [loadState])

  async function saveInstructions(lines: string[]) {
    if (lines.length === 0) {
      notifyError("Add at least one instruction", "Hall tickets need at least one instruction line.")
      return
    }
    setBusyAction("saveInstructions")
    try {
      const res = await api<{ settings: PdfSettings }>("/examination/hall-tickets/pdf-settings", {
        method: "PATCH",
        body: JSON.stringify({ hallTicketInstructions: lines }),
      })
      setSettings(res.settings)
      if (state) {
        setState({ ...state, pdfSettings: res.settings })
      }
      notifySuccess("Examination instructions saved.")
      setInstructionsDialogOpen(false)
      void loadState({ preserveSelection: true })
    } catch (error) {
      notifyApiFailure(error, "Instructions could not be saved.")
    } finally {
      setBusyAction(null)
    }
  }

  async function saveSettings() {
    if (!settings) {
      return
    }
    setBusyAction("saveSettings")
    const toastId = toast.loading("Saving PDF settings…", { description: "Please wait." })
    try {
      const res = await api<{ settings: PdfSettings }>("/examination/hall-tickets/pdf-settings", {
        method: "PATCH",
        body: JSON.stringify(settings),
      })
      setSettings(res.settings)
      notifySuccess("PDF settings saved.")
      void loadState()
    } catch (error) {
      notifyApiFailure(error, "PDF settings could not be saved.")
    } finally {
      toast.dismiss(toastId)
      setBusyAction(null)
    }
  }

  function toggleStudent(enrollmentId: string, checked: boolean) {
    setSelectedEnrollmentIds((current) => {
      const next = new Set(current)
      if (checked) {
        next.add(enrollmentId)
      } else {
        next.delete(enrollmentId)
      }
      return next
    })
  }

  function setAllStudentsSelected(checked: boolean) {
    if (checked) {
      setSelectedEnrollmentIds(new Set(students.map((row) => row.enrollmentId)))
      return
    }
    setSelectedEnrollmentIds(new Set())
  }

  async function generate() {
    if (!examinationId || selectedEnrollmentIds.size === 0 || controlsLocked) {
      return
    }
    if (isPublished) {
      const confirmed = window.confirm(
        "Regenerating replaces the current hall tickets. Students and parents will only see the new PDFs after you publish again. Continue?",
      )
      if (!confirmed) {
        return
      }
    }
    setBusyAction("generate")
    const count = selectedEnrollmentIds.size
    const toastId = toast.loading(`Generating hall tickets for ${count} student${count === 1 ? "" : "s"}…`, {
      description: "Please wait. This can take up to a minute for a full class.",
    })
    try {
      const res = await api<HallTicketState>(`/examination/instances/${examinationId}/hall-tickets/generate`, {
        method: "POST",
        body: JSON.stringify({ studentEnrollmentIds: [...selectedEnrollmentIds] }),
      })
      applyState(res, { preserveSelection: true })
      notifySuccess(`Hall tickets generated for ${count} student(s).`, "Publish them so students and parents can download.")
    } catch (error) {
      notifyApiFailure(error, "Hall tickets could not be generated.")
    } finally {
      toast.dismiss(toastId)
      setBusyAction(null)
    }
  }

  async function publish() {
    if (!examinationId || controlsLocked || !canPublish) {
      return
    }
    setBusyAction("publish")
    const toastId = toast.loading("Publishing hall tickets…", {
      description: "Please wait. Parents and students will be notified when this finishes.",
    })
    try {
      const res = await api<HallTicketState>(`/examination/instances/${examinationId}/hall-tickets/publish`, {
        method: "POST",
        body: "{}",
      })
      setState(res)
      if (res.batch?.status === "published") {
        notifySuccess("Hall tickets are published.")
      }
      await loadState({ preserveSelection: true })
    } catch (error) {
      notifyApiFailure(error, "Hall tickets could not be published.")
    } finally {
      toast.dismiss(toastId)
      setBusyAction(null)
    }
  }

  async function downloadZip() {
    if (!examinationId || !canDownloadZip || controlsLocked) {
      return
    }
    setBusyAction("downloadZip")
    const toastId = toast.loading("Preparing ZIP download…", { description: "Please wait." })
    try {
      await downloadBlob(
        `/examination/hall-tickets/zip?examinationId=${encodeURIComponent(examinationId)}`,
        "hall-tickets.zip",
      )
      notifySuccess("Hall tickets ZIP downloaded.")
    } catch {
      notifyApiFailure(new Error("zip"), "ZIP download failed.")
    } finally {
      toast.dismiss(toastId)
      setBusyAction(null)
    }
  }

  async function previewPdf(enrollmentId: string) {
    if (!examinationId || !enrollmentId) {
      return
    }
    const params = new URLSearchParams({
      examinationId,
      studentEnrollmentId: enrollmentId,
    })
    const response = await fetch(`/api/v1/school/examination/hall-tickets/preview-pdf?${params.toString()}`, {
      credentials: "include",
    })
    if (!response.ok) {
      notifyApiFailure(new Error("Preview failed"), "Hall ticket preview could not be loaded.")
      return
    }
    const blob = await response.blob()
    window.open(URL.createObjectURL(blob), "_blank")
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
      <div className="space-y-1">
        <Label>Examination</Label>
        <select
          className="border-input bg-background h-9 w-full max-w-md rounded-md border px-3 text-sm"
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

      {state ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Generation status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>
              Eligible students: <span className="font-medium">{state.eligibleStudentCount}</span>
            </p>
            <p>
              Timetable:{" "}
              {state.timetablePublished ? (
                <span className="text-green-700 dark:text-green-400">Published</span>
              ) : (
                <span className="text-amber-700 dark:text-amber-400">Not published - publish the timetable first.</span>
              )}
            </p>
            {state.batch ? (
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge value={formatHallTicketBatchStatus(state.batch.status)} />
                  <span className="text-muted-foreground">
                    {state.batch.generatedCount}/{state.batch.studentCount} hall tickets
                    {state.batch.failedCount > 0 ? ` · ${state.batch.failedCount} failed` : ""}
                  </span>
                </div>
                {isGenerated ? (
                  <p className="text-green-700 text-xs font-medium dark:text-green-400">
                    Generated. Publish hall tickets to make them available to students and parents.
                  </p>
                ) : null}
                {isGenerating ? (
                  <p className="text-primary text-xs font-medium">Generating hall tickets - please wait…</p>
                ) : null}
                {isPublishing ? (
                  <p className="text-primary text-xs font-medium">Publishing hall tickets - please wait…</p>
                ) : null}
                {isPublished && state.batch.publishedAt ? (
                  <p className="text-muted-foreground text-xs">
                    Published {new Date(state.batch.publishedAt).toLocaleString()}. Regenerate and publish again only if
                    you need to update PDFs.
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="text-muted-foreground">No hall tickets generated yet.</p>
            )}
          </CardContent>
        </Card>
      ) : null}

      {settings ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">PDF settings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {settingToggles.map((toggle) => (
              <div key={toggle.key} className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={settings[toggle.key]}
                      onChange={(event) => setSettings({ ...settings, [toggle.key]: event.target.checked })}
                    />
                    {toggle.label}
                  </label>
                  {toggle.key === "showExaminationInstructions" ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2"
                      disabled={controlsLocked || !state}
                      onClick={() => setInstructionsDialogOpen(true)}
                    >
                      <IconPencil className="mr-1 size-3.5" />
                      Edit
                    </Button>
                  ) : null}
                </div>
                {toggle.key === "showSignatureArea" ? (
                  <p className="text-muted-foreground pl-6 text-xs">
                    Upload the principal signature in{" "}
                    <Link href="/school-setup/profile" className="text-primary underline-offset-2 hover:underline">
                      School Setup → School profile
                    </Link>
                    .
                  </p>
                ) : null}
                {toggle.key === "showSealArea" ? (
                  <p className="text-muted-foreground pl-6 text-xs">
                    Upload the school seal in{" "}
                    <Link href="/school-setup/profile" className="text-primary underline-offset-2 hover:underline">
                      School Setup → School profile
                    </Link>
                    .
                  </p>
                ) : null}
              </div>
            ))}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={controlsLocked}
              onClick={() => void saveSettings()}
            >
              {busyAction === "saveSettings" ? (
                <>
                  <IconLoader2 className="mr-2 size-4 animate-spin" />
                  Saving…
                </>
              ) : (
                "Save PDF settings"
              )}
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {settings && state ? (
        <HallTicketInstructionsDialog
          open={instructionsDialogOpen}
          onOpenChange={setInstructionsDialogOpen}
          initialLines={hallTicketInstructionsForEditor(settings, state)}
          saving={busyAction === "saveInstructions"}
          onSave={saveInstructions}
        />
      ) : null}

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
          <div>
            <CardTitle className="text-base">Students</CardTitle>
            <p className="text-muted-foreground mt-1 text-sm">
              {selectedEnrollmentIds.size} of {students.length} selected for generation
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAllStudentsSelected(true)}
              disabled={students.length === 0 || controlsLocked}
            >
              Select all
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAllStudentsSelected(false)}
              disabled={selectedEnrollmentIds.size === 0 || controlsLocked}
            >
              Clear selection
            </Button>
          </div>
        </CardHeader>
        <CardContent className="max-h-80 overflow-auto p-0">
          {students.length === 0 ? (
            <p className="text-muted-foreground px-4 py-3 text-sm">No eligible students in this section.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox
                      checked={allSelected ? true : someSelected ? "indeterminate" : false}
                      onCheckedChange={() => setAllStudentsSelected(!allSelected)}
                      aria-label="Select all students"
                      className={controlsLocked ? "pointer-events-none opacity-50" : undefined}
                    />
                  </TableHead>
                  <TableHead>Roll</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead className="text-right">Preview</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map((student) => (
                  <TableRow key={student.enrollmentId}>
                    <TableCell>
                      <Checkbox
                        checked={selectedEnrollmentIds.has(student.enrollmentId)}
                        onCheckedChange={(value) => toggleStudent(student.enrollmentId, value === true)}
                        aria-label={`Select ${student.displayName}`}
                        className={controlsLocked ? "pointer-events-none opacity-50" : undefined}
                      />
                    </TableCell>
                    <TableCell className="tabular-nums">{student.rollNumber}</TableCell>
                    <TableCell>{student.displayName}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={controlsLocked}
                        onClick={() => void previewPdf(student.enrollmentId)}
                      >
                        Preview
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {isGenerating || isPublishing ? (
        <div
          className="border-primary/25 bg-primary/5 flex items-start gap-3 rounded-lg border px-4 py-3"
          role="status"
          aria-live="polite"
        >
          <IconLoader2 className="text-primary mt-0.5 size-5 shrink-0 animate-spin" aria-hidden />
          <div className="space-y-0.5 text-sm">
            <p className="font-medium">
              {isGenerating ? "Generating hall tickets…" : "Publishing hall tickets…"}
            </p>
            <p className="text-muted-foreground">
              Please wait and keep this tab open. Other actions are disabled until this finishes.
            </p>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant={isGenerated ? "outline" : "secondary"}
          disabled={isGenerated || controlsLocked || !state?.timetablePublished || selectedEnrollmentIds.size === 0}
          onClick={() => void generate()}
        >
          {busyAction === "generate" ? (
            <>
              <IconLoader2 className="mr-2 size-4 animate-spin" />
              Generating… please wait
            </>
          ) : isGenerated ? (
            "Generated"
          ) : (
            <>
              {isPublished ? "Regenerate" : "Generate"} hall tickets ({selectedEnrollmentIds.size})
            </>
          )}
        </Button>
        {isGenerated || isPublished ? (
          <Button
            type="button"
            variant="outline"
            disabled={controlsLocked || !state?.timetablePublished || selectedEnrollmentIds.size === 0}
            onClick={() => void generate()}
          >
            Regenerate
          </Button>
        ) : null}
        <Button
          type="button"
          variant={isPublished ? "outline" : "default"}
          disabled={controlsLocked || !canPublish}
          onClick={() => void publish()}
        >
          {busyAction === "publish" ? (
            <>
              <IconLoader2 className="mr-2 size-4 animate-spin" />
              Publishing… please wait
            </>
          ) : isPublished ? (
            "Published"
          ) : (
            "Publish hall tickets"
          )}
        </Button>
        <Button type="button" variant="outline" disabled={controlsLocked || !canDownloadZip} onClick={() => void downloadZip()}>
          {busyAction === "downloadZip" ? (
            <>
              <IconLoader2 className="mr-2 size-4 animate-spin" />
              Preparing ZIP…
            </>
          ) : (
            "Download ZIP"
          )}
        </Button>
      </div>
    </div>
  )
}